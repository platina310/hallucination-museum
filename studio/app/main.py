"""환각 미술관 스튜디오 — 인트로 영상 제작용 MCP 서버.

Claude가 감독·편집·검수를 맡고, 이 서버가 생성 도구를 이어 준다.
- 이미지: ChatGPT Images 2.0 (gpt-image-2, fal 경유)
- 영상: Seedance 2.5 (fal 경유)
- 음성·받아쓰기: ElevenLabs
- 음악: Suno 공식 MCP(별도 커넥터)로 만들고, 여기서는 import_url로 가져와 보관만 한다
만든 파일은 모두 GitHub 저장소의 studio-assets 가지에 쌓인다.

실행: uvicorn app.main:app --reload   (studio 폴더에서)
MCP 주소: /mcp/<STUDIO_TOKEN>  (돈이 드는 도구라서 주소 자체를 암호로 쓴다)
"""
from __future__ import annotations

import functools
import json
import logging
from contextlib import asynccontextmanager

import httpx

from fastapi import FastAPI

from . import config, providers, storage

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("studio")

try:
    from mcp.server.mcpserver import MCPServer
    from mcp.server.mcpserver.exceptions import ToolError
    from mcp.server.transport_security import TransportSecuritySettings
except ImportError:  # pragma: no cover
    MCPServer = None  # type: ignore[assignment]
    ToolError = RuntimeError  # type: ignore[assignment,misc]


def _explain(fn):
    """도구가 실패하면 이유를 Claude에게 그대로 보여 준다 (MCP는 기본으로 실패 이유를 숨긴다).

    키 값은 오류 문구에 들어가지 않는다. 바깥 서비스의 응답 앞부분과 주소(키 없음)만 담는다.
    """

    @functools.wraps(fn)
    async def wrapper(*args, **kwargs):
        try:
            return await fn(*args, **kwargs)
        except ToolError:
            raise
        except httpx.HTTPStatusError as exc:
            r = exc.response
            where = str(r.request.url).split("?")[0]
            log.warning("%s 실패: %s %s %s", fn.__name__, r.status_code, where, r.text[:300])
            raise ToolError(f"{r.status_code} {where}: {r.text[:500]}") from exc
        except Exception as exc:  # noqa: BLE001
            log.exception("%s 실패", fn.__name__)
            raise ToolError(f"{type(exc).__name__}: {exc}") from exc

    return wrapper


def _ref(asset: str) -> str:
    """저장소 경로·이름·주소 무엇이든 외부에서 읽을 수 있는 주소로 바꾼다."""
    if asset.startswith("https://"):
        return asset
    if asset.startswith("http://"):
        raise ValueError("https 주소만 받음")
    path = asset if asset.startswith(config.ASSET_DIR + "/") else storage.path_of(asset)
    return storage.raw_url(path)


def _ext(url: str, fallback: str) -> str:
    tail = url.split("?")[0].rsplit("/", 1)[-1]
    return tail.rsplit(".", 1)[-1].lower() if "." in tail else fallback


async def _finish(kind: str, name: str, result: dict) -> dict:
    """fal 결과 파일을 내려받아 보관소에 올린다."""
    saved = []
    if kind == "image":
        images = result.get("images") or []
        for i, img in enumerate(images):
            stem = name if len(images) == 1 else f"{name}-{i + 1}"
            data = await storage.download(img["url"])
            saved.append(await storage.save(f"{stem}.{_ext(img['url'], 'png')}", data, f"image {stem}"))
    else:
        video = result["video"]
        data = await storage.download(video["url"])
        saved.append(await storage.save(f"{name}.{_ext(video['url'], 'mp4')}", data, f"video {name}"))
        if result.get("last_frame"):
            lf = result["last_frame"]
            data = await storage.download(lf["url"])
            saved.append(await storage.save(f"{name}-last.{_ext(lf['url'], 'png')}", data, f"last frame {name}"))
    return {"status": "done", "files": saved, "seed": result.get("seed"), "draft_id": result.get("draft_id")}


async def _run(kind: str, name: str, model: str, payload: dict) -> dict:
    status_url, response_url = await providers.fal_submit(model, payload)
    job_id = providers.encode_job(kind, name, status_url, response_url)
    result = await providers.fal_wait(status_url, response_url, config.WAIT_SECONDS)
    if result is None:
        return {"status": "running", "job_id": job_id, "next": "check_job(job_id)로 이어서 받기. 영상은 몇 분 걸림"}
    out = await _finish(kind, name, result)
    out["job_id"] = job_id
    return out


# ------------------------------------------------------------------ 도구


async def studio_status() -> dict:
    """서버에 어떤 키가 들어 있는지, 소재가 어디 쌓이는지 확인한다. 작업 시작 전에 한 번 부른다."""
    return {
        "image_video_fal": bool(config.FAL_KEY),
        "voice_elevenlabs": bool(config.ELEVENLABS_API_KEY),
        "storage_github": bool(config.GITHUB_TOKEN),
        "storage": f"{config.GITHUB_REPO}@{config.ASSET_BRANCH}:{config.ASSET_DIR}",
        "image_model": config.IMAGE_MODEL,
        "video_model": config.VIDEO_MODEL,
        "tts_model": config.TTS_MODEL,
        "limits": {"max_video_seconds": config.MAX_VIDEO_SECONDS, "resolutions": sorted(config.ALLOWED_RESOLUTIONS)},
    }


async def find_voice(query: str, language: str = "ko") -> dict:
    """ElevenLabs에서 목소리를 찾는다. 내 목소리(my_voices)와 공개 라이브러리(library)를 함께 돌려준다.

    speak에는 voice_id를 넘긴다. 예: query="Song Minji"
    """
    return await providers.xi_find_voices(query, language or None)


async def speak(
    text: str,
    name: str,
    voice_id: str,
    model_id: str = "",
    stability: float | None = None,
    style: float | None = None,
) -> dict:
    """대사 한 줄을 ElevenLabs 음성(mp3)으로 만들어 보관한다. 글자별 시각(자막용 json)도 함께 저장한다.

    name: 확장자 없이. 예: "intro/vo/01-me". 같은 이름이면 덮어쓴다.
    stability: 0~1, 낮을수록 감정 폭이 큼. style: 0~1, 높을수록 과장됨.
    """
    audio, alignment = await providers.xi_speak(text, voice_id, model_id or config.TTS_MODEL, stability, style)
    a = await storage.save(f"{name}.mp3", audio, f"voice {name}")
    t = await storage.save(f"{name}.timing.json", json.dumps({"text": text, "alignment": alignment}, ensure_ascii=False).encode(), f"timing {name}")
    ends = alignment.get("character_end_times_seconds") or [0]
    return {"status": "done", "audio": a, "timing": t, "seconds": round(ends[-1], 2)}


async def transcribe(asset: str, language: str = "ko") -> dict:
    """보관한 음성이나 영상을 받아써서 대본과 대조한다 (검수용). 단어별 시각도 돌려준다."""
    data, filename = await storage.load(asset)
    result = await providers.xi_transcribe(data, filename, language or None)
    words = [
        {"text": w.get("text"), "start": w.get("start"), "end": w.get("end")}
        for w in result.get("words", [])
        if w.get("type", "word") == "word"
    ]
    return {"text": result.get("text", ""), "language": result.get("language_code"), "words": words[:400]}


async def make_image(
    prompt: str,
    name: str,
    width: int = 1280,
    height: int = 720,
    quality: str = "high",
    reference_images: list[str] | None = None,
    count: int = 1,
) -> dict:
    """ChatGPT Images 2.0(gpt-image-2)으로 그림을 만든다. reference_images를 주면 그 그림을 바탕으로 고친다(캐릭터 일관성).

    width·height는 16의 배수. reference_images에는 보관소 경로(예: "intro/img/guard.png")나 https 주소를 넣는다.
    오래 걸리면 job_id를 돌려준다.
    """
    if width % 16 or height % 16:
        raise ValueError("width와 height는 16의 배수여야 함")
    payload: dict = {
        "prompt": prompt,
        "image_size": {"width": width, "height": height},
        "quality": quality,
        "num_images": max(1, min(count, 4)),
        "output_format": "png",
    }
    model = config.IMAGE_MODEL
    if reference_images:
        payload["image_urls"] = [_ref(x) for x in reference_images]
        model = config.IMAGE_EDIT_MODEL
    return await _run("image", name, model, payload)


async def make_video(
    prompt: str,
    name: str,
    mode: str = "image",
    start_image: str = "",
    end_image: str = "",
    reference_images: list[str] | None = None,
    reference_audio: list[str] | None = None,
    reference_videos: list[str] | None = None,
    duration: int = 8,
    resolution: str = "720p",
    aspect_ratio: str = "16:9",
    generate_audio: bool = True,
    draft: bool = False,
    seed: int | None = None,
) -> dict:
    """Seedance 2.5로 영상 컷을 만든다. 보통 몇 분 걸리므로 job_id를 받고 check_job으로 이어 받는다.

    mode:
    - "image": start_image(첫 장면)에서 시작해 움직인다. end_image를 주면 그 장면으로 끝난다
    - "reference": 캐릭터·배경 그림, 목소리를 레퍼런스로 넣는다. 프롬프트에서 @Image1, @Audio1처럼 부른다
    - "text": 글만으로 만든다
    draft=True면 480p 미리보기(싸고 빠름). 마음에 들면 같은 설정으로 본 생성.
    """
    if not 4 <= duration <= config.MAX_VIDEO_SECONDS:
        raise ValueError(f"duration은 4~{config.MAX_VIDEO_SECONDS}초")
    if resolution not in config.ALLOWED_RESOLUTIONS:
        raise ValueError(f"resolution은 {sorted(config.ALLOWED_RESOLUTIONS)} 중 하나")
    payload: dict = {
        "prompt": prompt,
        "duration": str(duration),
        "resolution": resolution,
        "generate_audio": generate_audio,
        "draft": draft,
        "return_last_frame": True,  # 다음 컷의 첫 장면으로 쓴다
    }
    if seed is not None:
        payload["seed"] = seed
    if mode == "image":
        if not start_image:
            raise ValueError("mode=image에는 start_image가 필요함")
        payload["image_url"] = _ref(start_image)
        if end_image:
            payload["end_image_url"] = _ref(end_image)
    elif mode == "reference":
        payload["aspect_ratio"] = aspect_ratio
        if reference_images:
            payload["image_urls"] = [_ref(x) for x in reference_images]
        if reference_audio:
            payload["audio_urls"] = [_ref(x) for x in reference_audio]
        if reference_videos:
            payload["video_urls"] = [_ref(x) for x in reference_videos]
    elif mode == "text":
        payload["aspect_ratio"] = aspect_ratio
    else:
        raise ValueError("mode는 image, reference, text 중 하나")
    endpoint = {"image": "image-to-video", "reference": "reference-to-video", "text": "text-to-video"}[mode]
    return await _run("video", name, f"{config.VIDEO_MODEL}/{endpoint}", payload)


async def check_job(job_id: str) -> dict:
    """make_image·make_video가 돌려준 job_id의 진행을 확인하고, 끝났으면 파일을 보관소에 올린다."""
    job = providers.decode_job(job_id)
    result = await providers.fal_wait(job["s"], job["r"], config.WAIT_SECONDS)
    if result is None:
        return {"status": "running", "job_id": job_id}
    out = await _finish(job["k"], job["n"], result)
    out["job_id"] = job_id
    return out


async def import_url(url: str, name: str) -> dict:
    """바깥 주소의 파일(예: Suno MCP가 돌려준 곡 주소)을 내려받아 보관소에 올린다. name에는 확장자를 붙인다."""
    if not url.startswith("https://"):
        raise ValueError("https 주소만 받음")
    data = await storage.download(url)
    return {"status": "done", "file": await storage.save(name, data, f"import {name}")}


async def list_assets(prefix: str = "") -> dict:
    """보관소에 쌓인 소재 목록. prefix로 좁힌다. 예: "intro/img" """
    items = await storage.listing(prefix)
    return {"count": len(items), "items": items[:300]}


TOOLS = [studio_status, find_voice, speak, transcribe, make_image, make_video, check_job, import_url, list_assets]


def build():
    if MCPServer is None or not config.TOKEN_OK:
        if not config.TOKEN_OK:
            log.warning("STUDIO_TOKEN이 없거나 24자보다 짧아 MCP를 열지 않음")
        return None, None
    server = MCPServer(
        name="hallucination-museum-studio",
        title="환각 미술관 스튜디오",
        instructions=(
            "환각 미술관 인트로 영상을 만드는 생성 도구들이다. 이미지(gpt-image-2), 영상(Seedance 2.5), "
            "음성·받아쓰기(ElevenLabs), 소재 보관(GitHub studio-assets 가지). 모두 돈이 드는 호출이므로 "
            "draft와 낮은 해상도로 먼저 확인하고, 사용자가 정한 범위 안에서만 생성한다."
        ),
        version="0.1.0",
    )
    for fn in TOOLS:
        server.tool()(_explain(fn))
    http = server.streamable_http_app(
        streamable_http_path=f"/mcp/{config.STUDIO_TOKEN}",
        json_response=True,
        stateless_http=True,
        transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
    )
    return server, http


_mcp, _mcp_http = build()


@asynccontextmanager
async def lifespan(_: FastAPI):
    if _mcp is None:
        yield
        return
    async with _mcp.session_manager.run():
        yield


app = FastAPI(title="환각 미술관 스튜디오", version="0.1.0", lifespan=lifespan, docs_url=None, redoc_url=None)


@app.get("/health")
def health() -> dict:
    return {
        "ok": True,
        "mcp": _mcp is not None,
        "keys": {"fal": bool(config.FAL_KEY), "elevenlabs": bool(config.ELEVENLABS_API_KEY), "github": bool(config.GITHUB_TOKEN)},
    }


if _mcp_http is not None:
    app.mount("/", _mcp_http)
