"""바깥 생성 서비스 호출. fal(이미지·영상)과 ElevenLabs(음성·받아쓰기)."""
from __future__ import annotations

import asyncio
import base64
import json
import time

import httpx

from . import config

FAL_QUEUE = "https://queue.fal.run"
XI = "https://api.elevenlabs.io"


class NotConfigured(RuntimeError):
    pass


def need(key: str, label: str) -> None:
    if not key:
        raise NotConfigured(f"{label} 키가 서버에 없음. Render의 Environment에 넣어야 함")


# ---------- fal: 대기열에 넣고, 상태를 보고, 결과를 받는다 ----------

def _fal_headers() -> dict:
    return {"Authorization": f"Key {config.FAL_KEY}", "Content-Type": "application/json"}


def encode_job(kind: str, name: str, status_url: str, response_url: str) -> str:
    """작업 번호. 서버가 잠들었다 깨도 이어 받을 수 있게 필요한 정보를 번호 안에 담는다."""
    raw = json.dumps({"k": kind, "n": name, "s": status_url, "r": response_url}, separators=(",", ":"))
    return base64.urlsafe_b64encode(raw.encode()).decode().rstrip("=")


def decode_job(job_id: str) -> dict:
    pad = "=" * (-len(job_id) % 4)
    data = json.loads(base64.urlsafe_b64decode(job_id + pad))
    for key in ("s", "r"):
        if not data[key].startswith(FAL_QUEUE + "/"):
            raise ValueError("작업 번호가 올바르지 않음")
    return data


async def fal_submit(model: str, payload: dict) -> tuple[str, str]:
    need(config.FAL_KEY, "FAL_KEY")
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(f"{FAL_QUEUE}/{model}", headers=_fal_headers(), json=payload)
        if r.status_code >= 400:
            raise RuntimeError(f"fal 요청 거절 {r.status_code}: {r.text[:500]}")
        body = r.json()
    return body["status_url"], body["response_url"]


async def fal_wait(status_url: str, response_url: str, wait: float) -> dict | None:
    """끝나면 결과를, 기다리는 시간 안에 안 끝나면 None을 돌려준다."""
    deadline = time.monotonic() + wait
    async with httpx.AsyncClient(timeout=60) as client:
        while True:
            s = await client.get(status_url, headers=_fal_headers())
            s.raise_for_status()
            status = s.json().get("status")
            if status == "COMPLETED":
                r = await client.get(response_url, headers=_fal_headers())
                if r.status_code >= 400:
                    raise RuntimeError(f"fal 생성 실패 {r.status_code}: {r.text[:800]}")
                return r.json()
            if time.monotonic() >= deadline:
                return None
            await asyncio.sleep(3)


# ---------- ElevenLabs ----------

def _xi() -> dict:
    need(config.ELEVENLABS_API_KEY, "ELEVENLABS_API_KEY")
    return {"xi-api-key": config.ELEVENLABS_API_KEY}


async def xi_find_voices(query: str, language: str | None) -> dict:
    async with httpx.AsyncClient(timeout=30) as client:
        mine = await client.get(f"{XI}/v2/voices", headers=_xi(), params={"search": query, "page_size": 20})
        mine.raise_for_status()
        params = {"search": query, "page_size": 20}
        if language:
            params["language"] = language
        shared = await client.get(f"{XI}/v1/shared-voices", headers=_xi(), params=params)
    return {
        "my_voices": [
            {"voice_id": v["voice_id"], "name": v["name"], "category": v.get("category"), "labels": v.get("labels")}
            for v in mine.json().get("voices", [])
        ],
        "library": [
            {"voice_id": v["voice_id"], "name": v["name"], "language": v.get("language"), "description": (v.get("description") or "")[:120]}
            for v in (shared.json().get("voices", []) if shared.status_code == 200 else [])
        ],
        "note": "library에만 있는 목소리는 ElevenLabs 화면에서 '내 목소리'에 추가해야 API로 쓸 수 있음",
    }


async def xi_speak(text: str, voice_id: str, model_id: str, stability: float | None, style: float | None) -> tuple[bytes, dict]:
    """음성과 글자별 시각(자막 맞추기용)을 함께 받는다."""
    body: dict = {"text": text, "model_id": model_id}
    settings = {}
    if stability is not None:
        settings["stability"] = stability
    if style is not None:
        settings["style"] = style
    if settings:
        body["voice_settings"] = settings
    async with httpx.AsyncClient(timeout=120) as client:
        r = await client.post(
            f"{XI}/v1/text-to-speech/{voice_id}/with-timestamps",
            headers=_xi(),
            params={"output_format": "mp3_44100_128"},
            json=body,
        )
        if r.status_code >= 400:
            raise RuntimeError(f"ElevenLabs 음성 생성 실패 {r.status_code}: {r.text[:500]}")
        data = r.json()
    return base64.b64decode(data["audio_base64"]), data.get("alignment") or {}


async def xi_transcribe(data: bytes, filename: str, language: str | None) -> dict:
    form = {"model_id": config.STT_MODEL}
    if language:
        form["language_code"] = language
    async with httpx.AsyncClient(timeout=300) as client:
        r = await client.post(
            f"{XI}/v1/speech-to-text",
            headers=_xi(),
            data=form,
            files={"file": (filename, data)},
        )
        if r.status_code >= 400:
            raise RuntimeError(f"ElevenLabs 받아쓰기 실패 {r.status_code}: {r.text[:500]}")
        return r.json()
