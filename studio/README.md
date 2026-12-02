# 환각 미술관 스튜디오 — Claude 주도 MCP 제작 파이프라인

인트로 영상을 사람이 서비스마다 돌아다니며 만들지 않고, Claude가 감독·편집·검수를 맡아 MCP로 생성 도구를 직접 부르는 방식

## 역할 나눔

| 단계 | 담당 | 연결 방식 |
|---|---|---|
| 기획(대본·샷 리스트·캐릭터 설정) | Claude | 이 문서 |
| 이미지 | ChatGPT Images 2.0 (gpt-image-2) | 스튜디오 MCP → fal |
| 음성 | ElevenLabs (나: Song Minji) | 스튜디오 MCP → ElevenLabs API |
| 음악 | Suno | Suno 공식 MCP (`https://api.suno.com/mcp`) |
| 영상 | Seedance 2.5 | 스튜디오 MCP → fal |
| 편집 | Claude | ffmpeg (컷 연결, 대사 상자·자막·도장 합성, 음량 맞춤) |
| 검수 | Claude | 프레임 추출 후 직접 확인, 음성 받아쓰기로 대본 대조, 음량 측정 |

MCP의 역할: Claude가 각 서비스를 도구로 직접 호출하고 결과 파일을 바로 받아 보게 하는 연결 규격. 덕분에 "만들기 → 검수 → 다시 만들기" 반복을 사람 손을 거치지 않고 돌림

## 스튜디오 MCP 서버 (`studio/`)

FastAPI 위에 MCP 서버를 얹은 구조. 게임 서버(`backend/`)의 `/mcp`와 같은 방식이지만 따로 띄움

| 도구 | 하는 일 |
|---|---|
| `studio_status` | 키 설정 여부, 보관 위치 확인 |
| `find_voice` | ElevenLabs 목소리 검색 |
| `speak` | 대사 → mp3, 글자별 시각(자막용 json) 함께 저장 |
| `transcribe` | 음성·영상 받아쓰기 (검수용) |
| `make_image` | gpt-image-2 생성. 레퍼런스 그림을 주면 그 그림을 고쳐 캐릭터 유지 |
| `make_video` | Seedance 2.5 생성 (첫 장면 이미지, 레퍼런스, 글) |
| `check_job` | 오래 걸리는 생성의 진행 확인, 끝나면 보관 |
| `import_url` | Suno 곡 같은 바깥 파일을 가져와 보관 |
| `list_assets` | 보관한 소재 목록 |

- 보관소: 이 저장소의 `studio-assets` 가지, `studio/assets/` 폴더. 공개 저장소라 raw 주소를 영상 모델 레퍼런스로 바로 넘김. 본편(main)은 그대로
- 보안: 돈이 드는 도구라서 MCP 주소 자체를 암호로 씀 (`/mcp/<STUDIO_TOKEN>`). 토큰이 없으면 MCP를 열지 않음
- 비용 안전장치: 영상 한 번 30초 이하, 해상도 480p·720p·1080p만 허용, 미리보기(draft) 우선

### 처음 설정

1. Render: Blueprint 동기화로 `hallucination-museum-studio` 서비스 생성, Environment에 `STUDIO_TOKEN`, `FAL_KEY`, `ELEVENLABS_API_KEY`, `GITHUB_TOKEN` 입력
2. claude.ai: Customize → Connectors → Add custom connector
   - 스튜디오: `https://hallucination-museum-studio.onrender.com/mcp/<STUDIO_TOKEN>`
   - Suno: `https://api.suno.com/mcp` (Suno 계정 로그인, Pro 크레딧 사용)
3. Claude Code에서 쓸 때: `claude mcp add --transport http studio https://hallucination-museum-studio.onrender.com/mcp/<STUDIO_TOKEN>`

### 로컬 실행·시험

```bash
cd studio
pip install -r requirements.txt pytest
python -m pytest -q tests        # 바깥 서비스 없이 흐름 확인
uvicorn app.main:app --reload    # STUDIO_TOKEN 등 환경변수 필요
```

## 인트로 영상 v2 제작 기록 (2026-12-02)

- 결과물: `public/video/intro.mp4` (1분 19초, 1280×720). 소재 원본은 `studio-assets` 가지의 `studio/assets/intro/`
- 이야기와 대사: 기존 인트로(v1) 최종 대본 그대로. 사람 대사는 말하듯, AI의 "~습니다·확실합니다"는 유지
- 화풍: 게임 화면과 이어지는 2D 일러스트, 어두운 백룸 분위기
- 글자(대사 상자, 쪽지 손글씨, "근거 없음" 도장, 이름표, 제목)는 생성 모델에 맡기지 않고 편집에서 합성 (`studio/edit/intro_v2.py`)

### 배역과 목소리

| 배역 | ElevenLabs 목소리 | 처리 |
|---|---|---|
| 나 (야간 점검원) | Song Minji | Eleven v3 모델, 줄마다 연기 지시(한숨, 놀람, 혼잣말) |
| 관장 AI | Han (Deep, Calm & Warm) | 안내 방송 스피커 효과 |
| 도 씨 | Bin | 그대로 |
| 루미 | Yunhae | 그대로 |
| 고 선생 | Harry Kim | 그대로 |

### 컷 구성

| 순서 | 길이 | 장면 | 소재 |
|---|---|---|---|
| 1 | 7.6초 | 정문 복도를 걸어감 (손이 나오기 전까지, 1.25배 느리게) | Seedance 2.5 (720p) |
| 2 | 6초 | 소등 후 손전등 | Seedance 2.5, 첫·끝 장면 지정 |
| 3 | 8초 | 손잡이를 돌려도 안 열림 | gpt-image-2로 손 맞춘 첫 장면 → Seedance 2.5 |
| 4 | 8초 | 관장 AI 스피커, "근거 없음" 도장 | Seedance 2.5 |
| 5 | 3.5초 | 선택지 세 개 | 4의 마지막 장면 + 편집 |
| 6 | 7.8초 | 관장 AI 두 번째 방송 | gpt-image-2 그림 + 카메라 움직임 |
| 7 | 3초 | "…어째 하나도 안 믿기는데." | gpt-image-2 그림 |
| 8~9 | 12.6초 | 쪽지를 집어 펼침, 손글씨가 한 줄씩 등장 | Seedance 2.5 + 편집 |
| 10~12 | 4초씩 | 도 씨, 루미, 고 선생 | 캐릭터 그림 → Seedance 2.5 |
| 13 | 4.6초 | "물어보고, 뒤져 보고, 맞춰 보자" | 편집 |
| 14 | 5.6초 | 제목, 관장 AI "탈출은 쉽습니다" | 편집 |

### 검수 기록

- 그림: 생성마다 Claude가 직접 열어 확인. 글자·워터마크 없음, 세 캐릭터의 얼굴·옷이 라인업 그림과 일치
- 대사: 받아쓰기(ElevenLabs Scribe)로 대본과 대조, 전 줄 일치
- 영상: 컷마다 1초 간격 프레임 확인
- 음량: 대사 구간이 배경음보다 약 5~8dB 크게 섞이도록 조정, 전체 -18 LUFS
- 사용자 검수로 고친 점
  - 관장 AI 목소리: 새 목소리 대신 v1과 같은 Han으로 복원
  - "나"의 연기가 어색함: 기존 모델의 감정 폭 확대안(B)보다 Eleven v3 연기 지시안(A)이 낫다는 판단으로 A 채택
  - 목소리는 젊은 여성인데 손과 팔은 성인 남성: 손이 나오는 컷 지시문에 "20대 여성의 가는 손, 남색 제복 소매"를 고정 문구로 넣고 쪽지 장면 그림도 다시 생성. 검수 기준에 손 생김새 추가
  - 컷마다 손 느낌이 다름(첫 손은 뼈가 도드라지고 두 번째 손은 굴곡이 없음): 영상 모델이 컷마다 손을 따로 그리는 문제. 첫 컷은 손이 나오기 전까지만 쓰고, 손잡이 컷은 쪽지 컷의 손 장면을 참고 그림으로 첫 장면을 만든 뒤 영상으로 다시 생성해 두 손을 통일. 손잡이 컷은 손이 화면 아래에 있어 대사 상자를 위로 이동

### 비용

- fal(이미지·영상): 약 $42. 480p 미리보기 6컷, 720p 본 생성 9컷(손잡이 컷 재생성 포함), 그림 약 13장
- ElevenLabs: Starter 요금제 크레딧 안
- Suno: 배경음 시안 2곡 생성(Pro 크레딧). 최종은 기존 곡 Empty Basement 재사용

### 시행착오

- 영상 모델은 컷마다 손·소품을 새로 그려서, 같은 사람의 손도 컷마다 달라짐. 글로 생김새를 고정해도 부족했고, 앞 컷의 장면을 참고 그림으로 넣어 첫 장면을 먼저 만드는 방식이 효과적
- ElevenLabs 무료 요금제는 라이브러리 목소리(Song Minji 등)를 API로 쓸 수 없음. 웹 화면에서는 되던 목소리라 원인 파악에 시간 소요. 유료(Starter) 전환으로 해결
- ElevenLabs 키는 기능별 권한이 따로 있어서 받아쓰기(Speech to Text) 권한을 따로 켜야 했음
- fal에 영상 7개를 한꺼번에 요청하자 잔액이 남아 있는데도 "잔액 소진"으로 거절. 접수한 작업마다 최대 비용을 미리 잡아 두는 것으로 보여 두세 개씩 나눠 요청
- MCP SDK가 도구 실패 이유를 숨겨서 처음에는 원인이 안 보였음. 바깥 서비스의 상태 코드와 응답을 그대로 돌려주도록 서버 수정
- Render 무료 서버가 잠들면 커넥터 연결이 30초 안에 안 돼 실패. 한 번 깨운 뒤 다시 연결
