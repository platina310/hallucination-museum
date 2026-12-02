"""스튜디오 서버 설정. 키는 모두 Render의 Environment 화면에 넣는다. 저장소에는 넣지 않는다."""
from __future__ import annotations

import os

# 이 서버 주소를 아는 사람만 쓰게 하는 암호. MCP 주소가 /mcp/<STUDIO_TOKEN> 이 된다.
# 비어 있거나 짧으면 MCP를 아예 열지 않는다 (돈이 드는 도구라서)
STUDIO_TOKEN = os.getenv("STUDIO_TOKEN", "")
TOKEN_OK = len(STUDIO_TOKEN) >= 24

FAL_KEY = os.getenv("FAL_KEY", "")  # 이미지(gpt-image-2)와 영상(Seedance 2.5)
ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY", "")  # 음성, 받아쓰기
GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "")  # 소재 보관 (저장소 Contents 쓰기 권한만)

GITHUB_REPO = os.getenv("GITHUB_REPO", "platina310/hallucination-museum")
ASSET_BRANCH = os.getenv("ASSET_BRANCH", "studio-assets")
ASSET_DIR = os.getenv("ASSET_DIR", "studio/assets")
MAX_ASSET_BYTES = int(os.getenv("MAX_ASSET_BYTES", str(60 * 1024 * 1024)))

IMAGE_MODEL = os.getenv("IMAGE_MODEL", "openai/gpt-image-2")
IMAGE_EDIT_MODEL = os.getenv("IMAGE_EDIT_MODEL", "openai/gpt-image-2/edit")
VIDEO_MODEL = os.getenv("VIDEO_MODEL", "bytedance/seedance-2.5")  # 뒤에 /text-to-video 등이 붙는다

TTS_MODEL = os.getenv("TTS_MODEL", "eleven_multilingual_v2")
STT_MODEL = os.getenv("STT_MODEL", "scribe_v1")

# 비용 안전장치
MAX_VIDEO_SECONDS = int(os.getenv("MAX_VIDEO_SECONDS", "30"))
ALLOWED_RESOLUTIONS = {"480p", "720p", "1080p"}

# 도구 한 번이 기다리는 최대 시간(초). 넘으면 작업 번호를 돌려주고 check_job으로 이어 받는다
WAIT_SECONDS = float(os.getenv("WAIT_SECONDS", "40"))
