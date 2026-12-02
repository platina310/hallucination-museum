"""만든 소재(이미지·음성·음악·영상)를 GitHub 저장소의 별도 가지에 올려 둔다.

왜 GitHub인가:
- Render 무료 서버는 잠들면 디스크가 비워진다. 파일을 서버에 두면 사라진다
- 저장소가 공개라서 raw 주소를 영상 모델(Seedance)에 레퍼런스로 그대로 넘길 수 있다
- Claude의 작업 공간에서 git으로 받아 편집할 수 있다

본편(main)을 더럽히지 않게 studio-assets 가지에만 올린다.
"""
from __future__ import annotations

import base64
import re

import httpx

from . import config

API = "https://api.github.com"


def _headers() -> dict:
    return {
        "Authorization": f"Bearer {config.GITHUB_TOKEN}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
    }


def clean_name(name: str) -> str:
    """파일 이름을 안전하게 바꾼다. 하위 폴더(/)는 허용하고 .. 같은 경로 탈출은 막는다."""
    parts = [re.sub(r"[^0-9A-Za-z가-힣._-]+", "-", p).strip("-.") for p in name.split("/")]
    parts = [p for p in parts if p]
    if not parts:
        raise ValueError("파일 이름이 비어 있음")
    return "/".join(parts)


def path_of(name: str) -> str:
    return f"{config.ASSET_DIR}/{clean_name(name)}"


def raw_url(path: str) -> str:
    return f"https://raw.githubusercontent.com/{config.GITHUB_REPO}/{config.ASSET_BRANCH}/{path}"


async def _ensure_branch(client: httpx.AsyncClient) -> None:
    r = await client.get(f"{API}/repos/{config.GITHUB_REPO}/git/ref/heads/{config.ASSET_BRANCH}", headers=_headers())
    if r.status_code == 200:
        return
    base = await client.get(f"{API}/repos/{config.GITHUB_REPO}/git/ref/heads/main", headers=_headers())
    base.raise_for_status()
    r = await client.post(
        f"{API}/repos/{config.GITHUB_REPO}/git/refs",
        headers=_headers(),
        json={"ref": f"refs/heads/{config.ASSET_BRANCH}", "sha": base.json()["object"]["sha"]},
    )
    if r.status_code not in (201, 422):  # 422: 동시에 만들어진 경우
        r.raise_for_status()


async def save(name: str, data: bytes, message: str) -> dict:
    """파일을 올리고 raw 주소를 돌려준다. 같은 이름이 있으면 덮어쓴다."""
    if len(data) > config.MAX_ASSET_BYTES:
        raise ValueError(f"파일이 너무 큼: {len(data)} bytes (한도 {config.MAX_ASSET_BYTES})")
    path = path_of(name)
    async with httpx.AsyncClient(timeout=120) as client:
        await _ensure_branch(client)
        url = f"{API}/repos/{config.GITHUB_REPO}/contents/{path}"
        old = await client.get(url, headers=_headers(), params={"ref": config.ASSET_BRANCH})
        body = {
            "message": f"studio: {message}"[:200],
            "content": base64.b64encode(data).decode(),
            "branch": config.ASSET_BRANCH,
        }
        if old.status_code == 200 and isinstance(old.json(), dict):
            body["sha"] = old.json()["sha"]
        r = await client.put(url, headers=_headers(), json=body)
        r.raise_for_status()
    return {"path": path, "url": raw_url(path), "bytes": len(data)}


async def load(path_or_url: str) -> tuple[bytes, str]:
    """저장해 둔 소재를 읽는다. 저장소 경로나 raw 주소 둘 다 받는다."""
    url = path_or_url if path_or_url.startswith("http") else raw_url(path_or_url if path_or_url.startswith(config.ASSET_DIR) else path_of(path_or_url))
    async with httpx.AsyncClient(timeout=120, follow_redirects=True) as client:
        r = await client.get(url)
        r.raise_for_status()
    return r.content, url.rsplit("/", 1)[-1]


async def listing(prefix: str = "") -> list[dict]:
    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.get(
            f"{API}/repos/{config.GITHUB_REPO}/git/trees/{config.ASSET_BRANCH}",
            headers=_headers(),
            params={"recursive": "1"},
        )
        if r.status_code == 404:
            return []
        r.raise_for_status()
    root = config.ASSET_DIR + "/" + (clean_name(prefix) if prefix else "")
    return [
        {"path": t["path"], "url": raw_url(t["path"]), "bytes": t.get("size")}
        for t in r.json().get("tree", [])
        if t["type"] == "blob" and t["path"].startswith(root)
    ]


async def download(url: str) -> bytes:
    async with httpx.AsyncClient(timeout=300, follow_redirects=True) as client:
        r = await client.get(url)
        r.raise_for_status()
    return r.content
