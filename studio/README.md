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

## 인트로 영상 제작안 (v2)

- 이야기: 기존 인트로(71초)와 동일. 야간 점검원이 지하 수장고에 갇히고, 관장 AI 안내 방송과 쪽지, 문지기 셋을 만남
- 화풍: 게임 화면과 이어지는 2D 일러스트(역전재판풍 반신 인물, 평면 채색, 어두운 백룸 분위기). 사람 대사의 말투와 AI의 "~습니다·확실합니다" 구분 유지
- 글자: 대사 상자, 쪽지 글, "근거 없음" 도장, 제목은 생성 모델에 맡기지 않고 편집에서 합성 (한글 깨짐 방지, 게임 UI와 통일)

| 컷 | 길이 | 장면 | 생성 | 소리 |
|---|---|---|---|---|
| 1 | 8초 | 수장고 정문 복도, 따뜻한 형광등, 1인칭 손전등 | 이미지 → 영상 | 나 "여기만 보면 오늘 점검도 끝이네" |
| 2 | 6초 | 형광등 깜빡임 후 소등, 손전등 원만 남음, 손잡이 철컥 | 컷 1 마지막 장면 → 영상 | 나 "어? 문이…" |
| 3 | 10초 | 벽 스피커 클로즈업, 빨간 표시등 | 이미지 → 영상 | 관장 AI 안내 방송 + "근거 없음" 도장 |
| 4 | 3초 | 선택지 세 개 | 컷 3 정지 장면 + 편집 | 없음 |
| 5 | 10초 | 스피커, 손전등 흔들림 | 컷 3 레퍼런스 → 영상 | 관장 AI 답변, 나 "…어째 하나도 안 믿기는" |
| 6 | 9초 | 바닥의 접힌 쪽지를 집어 펼침 | 이미지 → 영상 | 쪽지 글 합성 |
| 7~9 | 4초씩 | 도 씨·루미·고 선생 등장 (반신, 눈 깜빡임·표정) | 캐릭터 시트 → 영상 | 각자 첫 대사 |
| 10 | 6초 | 문구 카드 "물어보고 뒤져 보고 맞춰 보자" | 편집 | 음악 |
| 11 | 7초 | 제목 "환각 미술관", 목표: 오늘 안에 퇴근 | 편집 | 관장 AI "탈출은 쉽습니다. 확실합니다" |

### 생성 순서

1. 캐릭터 시트(도 씨·루미·고 선생·관장 AI 스피커)와 배경 2장(점등·소등)을 gpt-image-2로 생성, 이후 모든 컷의 레퍼런스로 고정
2. 대사 전부 `speak`로 생성, 받아쓰기로 대본과 대조
3. Suno MCP로 배경음 생성 (기존 `empty-basement.mp3`와 비교해 선택)
4. 영상 컷을 480p 미리보기로 먼저 생성, 검수 통과한 컷만 720p 본 생성
5. ffmpeg로 연결, 대사 상자·자막 합성, 음량 맞춤 (-16 LUFS 기준)
6. 최종 검수 후 `public/video/intro.mp4` 교체

### 검수 기준

- 화면: 컷마다 1초 간격 프레임 확인. 캐릭터 얼굴·옷이 시트와 같은지, 생성된 글자·워터마크가 없는지, 손·문 같은 형태가 무너지지 않았는지
- 음성: 받아쓰기 결과와 대본 글자 대조, 틀린 단어가 있으면 그 줄만 재생성
- 소리: 대사가 음악에 묻히지 않는지(대사 구간 음악 -12dB), 전체 음량
- 길이: 70초 안팎, 장면 전환이 대사보다 먼저 끊기지 않는지

### 예상 비용 (fal 표시 가격 기준)

- Seedance 2.5: 480p 미리보기 초당 약 $0.22, 720p 초당 약 $0.47. 영상 컷 약 50초 기준 미리보기 약 $11, 본 생성 약 $24, 재생성 여유 포함 약 $40
- gpt-image-2: 그림 10장 안팎, 몇 달러 수준
- ElevenLabs·Suno: 기존 구독 크레딧 안에서 처리
