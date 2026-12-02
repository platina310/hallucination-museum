"""외부 서비스 없이 스튜디오 서버의 흐름을 확인한다 (fal·ElevenLabs·GitHub 응답을 흉내 낸다)."""
import base64
import json
import os

os.environ.setdefault("STUDIO_TOKEN", "t" * 32)
os.environ.setdefault("FAL_KEY", "fal-test")
os.environ.setdefault("ELEVENLABS_API_KEY", "xi-test")
os.environ.setdefault("GITHUB_TOKEN", "gh-test")
os.environ.setdefault("WAIT_SECONDS", "0")

import asyncio
import httpx
import pytest

from app import main, providers, storage

FILES: dict[str, bytes] = {}
CALLS: list[tuple[str, str, dict]] = []


def handler(req: httpx.Request) -> httpx.Response:
    url = str(req.url)
    body = json.loads(req.content) if req.content and req.headers.get("content-type", "").startswith("application/json") else {}
    CALLS.append((req.method, url, body))
    if "api.github.com" in url:
        if "/git/ref/heads/" in url:
            return httpx.Response(200, json={"object": {"sha": "abc"}})
        if "/contents/" in url and req.method == "GET":
            return httpx.Response(404)
        if "/contents/" in url and req.method == "PUT":
            path = url.split("/contents/")[1].split("?")[0]
            FILES[path] = base64.b64decode(body["content"])
            return httpx.Response(201, json={})
        if "/git/trees/" in url:
            return httpx.Response(200, json={"tree": [{"type": "blob", "path": p, "size": len(d)} for p, d in FILES.items()]})
    if url.startswith("https://queue.fal.run/") and req.method == "POST":
        return httpx.Response(200, json={"request_id": "r1", "status_url": "https://queue.fal.run/x/requests/r1/status", "response_url": "https://queue.fal.run/x/requests/r1"})
    if url.endswith("/status"):
        return httpx.Response(200, json={"status": "COMPLETED"})
    if url == "https://queue.fal.run/x/requests/r1":
        if CALLS and any("seedance" in c[1] for c in CALLS):
            return httpx.Response(200, json={"video": {"url": "https://v3b.fal.media/v.mp4"}, "last_frame": {"url": "https://v3b.fal.media/l.png"}, "seed": 7})
        return httpx.Response(200, json={"images": [{"url": "https://v3b.fal.media/i.png"}]})
    if "fal.media" in url:
        return httpx.Response(200, content=b"BIN")
    if "with-timestamps" in url:
        return httpx.Response(200, json={"audio_base64": base64.b64encode(b"MP3").decode(), "alignment": {"character_end_times_seconds": [0.1, 2.345]}})
    return httpx.Response(404, text="unexpected " + url)


@pytest.fixture(autouse=True)
def mock(monkeypatch):
    real = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **{k: v for k, v in kw.items() if k != "transport"}))
    FILES.clear(); CALLS.clear()


def test_image_then_video_uses_raw_url():
    out = asyncio.run(main.make_image("night guard", "intro/img/guard"))
    assert out["status"] == "done"
    assert "studio/assets/intro/img/guard.png" in FILES
    CALLS.clear()
    v = asyncio.run(main.make_video("walk", "intro/cut01", start_image="intro/img/guard.png", duration=8))
    sent = [c for c in CALLS if c[0] == "POST" and "queue.fal.run" in c[1]][0]
    assert sent[1].endswith("bytedance/seedance-2.5/image-to-video")
    assert sent[2]["image_url"] == "https://raw.githubusercontent.com/platina310/hallucination-museum/studio-assets/studio/assets/intro/img/guard.png"
    assert sent[2]["duration"] == "8"
    assert {f["path"] for f in v["files"]} == {"studio/assets/intro/cut01.mp4", "studio/assets/intro/cut01-last.png"}


def test_running_job_roundtrip():
    job = providers.encode_job("video", "a/b", "https://queue.fal.run/x/requests/r1/status", "https://queue.fal.run/x/requests/r1")
    assert providers.decode_job(job)["n"] == "a/b"
    with pytest.raises(ValueError):
        providers.decode_job(providers.encode_job("video", "a", "https://evil.example/s", "https://evil.example/r"))


def test_speak_saves_audio_and_timing():
    out = asyncio.run(main.speak("여기만 보면 끝이네", "intro/vo/01", "voice123"))
    assert out["seconds"] == 2.35
    assert FILES["studio/assets/intro/vo/01.mp3"] == b"MP3"
    assert "studio/assets/intro/vo/01.timing.json" in FILES


def test_guards():
    with pytest.raises(ValueError):
        asyncio.run(main.make_video("x", "c", start_image="a.png", duration=60))
    with pytest.raises(ValueError):
        asyncio.run(main.make_video("x", "c", start_image="a.png", resolution="4k"))
    assert storage.clean_name("../../etc/passwd") == "etc/passwd"


def test_mcp_mounted_on_secret_path():
    from fastapi.testclient import TestClient
    with TestClient(main.app) as c:
        assert c.get("/health").json()["mcp"] is True
        r = c.post("/mcp/" + "t" * 32, json={"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}},
                   headers={"Accept": "application/json, text/event-stream", "MCP-Protocol-Version": "2025-06-18"})
        names = {t["name"] for t in r.json()["result"]["tools"]}
        assert {"make_image", "make_video", "speak", "check_job"} <= names
        assert c.post("/mcp/wrong", json={}).status_code == 404
        # 실패 이유가 Claude에게 보인다
        r = c.post("/mcp/" + "t" * 32, json={"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "make_video", "arguments": {"prompt": "x", "name": "c", "start_image": "a.png", "duration": 99}}},
                   headers={"Accept": "application/json, text/event-stream", "MCP-Protocol-Version": "2025-06-18"})
        res = r.json()["result"]
        assert res["isError"] is True
        assert "duration" in res["content"][0]["text"]
        tools = c.post("/mcp/" + "t" * 32, json={"jsonrpc": "2.0", "id": 3, "method": "tools/list", "params": {}},
                       headers={"Accept": "application/json, text/event-stream", "MCP-Protocol-Version": "2025-06-18"}).json()["result"]["tools"]
        speak = [t for t in tools if t["name"] == "speak"][0]
        assert set(speak["inputSchema"]["required"]) == {"text", "name", "voice_id"}
