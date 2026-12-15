// 상세 자료. 팀 페이지에서 줄인 내용을 모아 둔 작업 기록이다 (/detail).
// 발표는 Idea.tsx(팀 페이지)로 하고, 여기에는 벤치마킹, 사용성 개선 전체, 시스템 설계, 시행착오 전체, 강의 조건 대조표를 둔다.
// 표의 내용은 아래 배열만 고치면 된다. 여러 화면이 같이 쓰는 내용은 src/content/shared.ts에 있다.
import { Pill } from '../components/Marks'
import { API_URL, IDEA_URL, GAME_URL, REPO_URL, SCHEDULE, SWAGGER_URL, TEAM } from '../content/shared'
import { PERF_ROWS, QA_CHECKED_ON, SECURITY_CHECKS, TRIALS, UX_FIXED_ON, UX_FIXES } from '../content/results'
import type { Status } from '../content/shared'

// 강의계획서와 「퀴즈 및 팀 프로젝트 안내」의 조건. 진행 상황이 바뀌면 status와 statusText를 고친다.
const CONDITIONS: { condition: string; plan: string; status: Status; statusText: string }[] = [
  { condition: 'React 화면 (필수)', plan: '팀 페이지, 수장고 지도, 방 5개, 정문, 분석 페이지를 React로 구현', status: 'ok', statusText: '방 5개와 정문' },
  { condition: '프런트엔드에 입력·로딩·오류·응답·출처 표시', plan: '지시의 방과 서가의 방에 다섯 상태 구현. 빈 결과는 "근거 없음", 답한 쪽(Gemini 또는 대본)도 표시', status: 'ok', statusText: '구현' },
  { condition: 'LLM 연동 (필수). 서버에서 LLM API 호출', plan: 'FastAPI에서 Gemini 3.5 Flash-Lite 호출. 도 씨의 대화, 고 선생의 답, 조절기의 세 번 답(이 방만 3.1 Flash-Lite), 신입 문지기의 응대를 생성. 실패하면 그 요청만 정해진 대본으로 답변', status: 'ok', statusText: '11월 26일 연결' },
  { condition: '클라우드 배포 (필수). Vercel, Render, Supabase', plan: '화면은 Vercel, 서버는 Render, DB는 Supabase에 배포', status: 'ok', statusText: '세 곳 배포' },
  { condition: 'PostgreSQL. RAG를 쓰면 pgvector', plan: '서가 문서 12건의 임베딩을 pgvector에 저장. 플레이 로그, 실험 로그, 퀴즈 응답·방 통과 기록 테이블', status: 'ok', statusText: 'pgvector 사용' },
  { condition: 'GitHub 저장소. 소스, 실행 방법, 모델·프롬프트·검증 기록', plan: '실행 방법, 서버 구조, 방별 모델과 지시문, 검증 기록을 README에 정리. 지시문 원문은 backend/app, 실험 결과와 검색 점검은 data 폴더', status: 'ok', statusText: 'README에 기록' },
  { condition: '데이터 출처 명시와 분석 페이지', plan: '출처, 라이선스, 내려받은 날짜와 건수는 팀 페이지의 데이터 구역. 분석 페이지(/stats)에 수법 분포, 조건별 유출, 방별 통과와 퀴즈 정답률 변화', status: 'ok', statusText: '출처 명시, 분석 페이지 구현' },
  { condition: 'RAG 적용 팀은 우수 질의·응답 3건 실시간 시연', plan: '서가의 방에서 "비상문 비밀번호"(옛 문서가 걸려 틀린 답), "변경"(절반만 아는 답), "변경 개관"(정답)', status: 'ok', statusText: '실시간 시연 가능' },
  { condition: '5주차 공유. 사용자와 문제, 데이터와 분석, AI 계획, UI 프로토타입. 5~6분', plan: '팀 페이지에 주제, 사용자와 문제, 데이터, AI 계획 순서로 요약해 발표', status: 'ok', statusText: '발표 완료' },
  { condition: '5주차 제출. 발표 URL과 프로토타입 URL 두 개. 권한 요청 없이 열람', plan: '발표 URL은 첫 화면, 프로토타입 URL은 /prototype(지금은 /game으로 이어짐). 둘 다 로그인 없이 열림. 11월 23일 LMS 제출', status: 'ok', statusText: '제출 완료' },
  { condition: '8주차 발표는 슬라이드 없이 팀 페이지로. 실제 기능과 AI 응답 시연', plan: '팀 페이지를 React 서비스 안에 둠. 시연 때는 발표자 우선 모드로 Gemini 몫 확보', status: 'ok', statusText: '팀 페이지 완성' },
  { condition: '발표 자료에 주소 3가지. GitHub, 서비스, Swagger UI', plan: '아래 일정 구역에 기재', status: 'ok', statusText: '세 주소 기재' },
  { condition: '팀 4~5명', plan: `${TEAM.name} ${TEAM.members.length}명(${TEAM.members.join(', ')})`, status: 'ok', statusText: '확정' },
  { condition: '인증키는 .env로 분리. 민감·개인정보는 AI에 입력하지 않기. 무료 범위 우선', plan: '키는 Render 환경변수와 GitHub Secrets에만 보관. 이름, 별명, 접속 주소는 저장하지 않고 브라우저가 만든 무작위 번호만 저장. 입력에 든 전화번호와 이메일은 저장 전에 가림. 무료 등급으로 운영', status: 'ok', statusText: '적용' },
]

const GRADING: { item: string; weight: string; show: string }[] = [
  { item: '시스템 기능 설계·구현', weight: '30%', show: '방마다 다른 AI 활용 방식, 코드 판정 구조, 응답 검증과 오류 대응' },
  { item: 'Needs 파악·문제 정의', weight: '20%', show: 'AI 기초 교육 수요와 시장 규모, 경쟁·대체 서비스 6종 비교, SWOT, 입장 전후 퀴즈로 재는 학습 효과' },
  { item: 'UI/UX·사용성', weight: '20%', show: '임무와 다음 수 안내, PC·모바일 대응, 로딩·오류·빈 결과 처리, 고친 사례' },
  { item: '데이터·API 활용', weight: '10%', show: '공개 공격문 278,945건의 정제와 수법 분류, 지시문 네 조건의 유출률 실험, 판정 규칙을 고친 과정, 플레이 로그' },
  { item: '성능·보안 등 비기능', weight: '10%', show: '응답 속도를 구간별로 실측(질문 하나에 1초 안팎), 무료 한도와 발표자 우선 모드, 보안 점검 10항목과 남은 한계' },
  { item: '팀 페이지·배포·발표·시연', weight: '10%', show: '배포 주소 3가지, 방 하나를 실시간으로 탈출, RAG 3건' },
]


// 비주얼·음성·음악과 개발 도구. 지금 게임에 들어간 것과 하지 않은 것.
const MEDIA: { item: string; now: string; next: string; tool: string }[] = [
  { item: '인트로 영상', now: '수장고에 갇히는 과정을 담은 1분 19초 영상. 게임 시작 화면에서 재생. Claude가 MCP로 생성 도구를 직접 호출하고 편집·검수까지 맡아 다시 제작(v2)', next: '없음', tool: 'Claude(MCP 지휘, 편집·검수), ChatGPT Images 2.0, Seedance 2.5, ElevenLabs, Suno' },
  { item: '문지기 그림', now: '도 씨, 루미, 고 선생의 상반신 표정 그림. 인트로와 같은 화풍으로 그려 배경을 지우고 표정끼리 몸 위치를 맞춤. 하드 모드 2·3단계는 전용 그림. 관장 AI는 벽 화면의 얼굴. 별관의 조절기 모락과 로봇 새벽도 손그림 몸체에 화면 얼굴만 겹침. 하드 모드(기본)의 변화는 다섯 방 모두에 적용. 별관은 더 무섭게', next: '없음', tool: 'Claude(MCP 지휘, 배경 지우기·정렬·검수), ChatGPT Images 2.0' },
  { item: '방 장면', now: '경비실, 심문, 전시실, 자료실, 보존실, 초소, 정문 로비를 손그림 배경으로. 기존 장면을 배치 참고로 넣어 살펴볼 곳 자리를 유지하고, 열린 서랍·문·사진·문서·관장 화면처럼 바뀌는 것만 위에 겹침. 형광등 깜빡임과 스치는 그림자, 깜빡임 끄기 제공. 하드 모드에서는 방 화면 전체에 핏물이 흐르고, 방을 풀면 문지기의 변한 얼굴을 가까이 보여 준 뒤 통과 화면으로(방마다 전용 그림 5장)', next: '방마다 다른 효과음', tool: 'Claude(MCP 지휘, 합성·검수), ChatGPT Images 2.0' },
  { item: '전시 작품', now: '환각의 방에 걸리는 작품 3점(유화, 수채, 아크릴)을 원화로. 서명 옆 연도는 단서라 글자로 겹쳐 기록 카드와 일치', next: '없음', tool: 'ChatGPT Images 2.0' },
  { item: '서가', now: '검색하면 고 선생이 받은 책이 튀어나오고 잘린 책은 빗금으로 표시. 문서별 유사도 점수 표시', next: '없음', tool: '없음 (SVG)' },
  { item: '문지기 목소리', now: '인트로·엔딩 영상과 게임 안 정해진 대사 27줄(도 씨 진술, 루미 설명, 고 선생 인사, 관장 AI)을 배역별 목소리로. 도 씨는 그림에 맞춘 중년 목소리, 루미는 줄마다 같은 사람처럼 들리게 음높이를 맞춤. 받아쓰기로 대본과 대조. 끄기 가능', next: '서버 대본 답변도 녹음', tool: 'ElevenLabs (Eleven v3, Multilingual v2)' },
  { item: '엔딩·방 통과 영상', now: '정문을 나서면 27초 엔딩(정문이 열리고 문지기 셋이 배웅). 방을 통과하면 문지기의 4초 반응 영상', next: '없음', tool: 'Claude(MCP 지휘, 편집·검수), Seedance 2.5, ElevenLabs, Suno' },
  { item: '배경음', now: 'Suno로 만든 7곡. 수장고 지도와 인트로 영상은 "Empty Basement", 방 다섯 개와 정문은 저마다 다른 곡. 장소가 바뀌면 소리를 줄였다가 그곳의 곡으로 전환. 첫 조작부터 재생, 끄기 가능', next: '방마다 다른 효과음', tool: 'Suno' },
  { item: '개발 자동화', now: 'Claude로 화면과 서버 구현, 자동 플레이 확인. 공격문 정제와 실험, 서버 깨워 두기는 GitHub Actions에서 실행', next: '반복 작업과 교차 검증을 다른 명령줄 에이전트(Codex exec, agy)에 위임', tool: 'Claude, GitHub Actions' },
]

// 성공한 게임에서 가져온 장치. 수치의 출처는 페이지 맨 아래에 있다.
const BENCHMARKS: { game: string; result: string; device: string; ours: string }[] = [
  { game: 'Papers, Please', result: '10년간 500만 장 판매', device: '날마다 서류 규칙이 늘고 어려워짐', ours: '환각의 방: 라운드마다 검수 규칙 추가' },
  { game: 'Her Story', result: '검색을 게임으로 만든 대표작', device: '검색 결과를 앞의 5건만 표시', ours: '서가의 방: 앞의 3건만 AI에게 전달' },
  { game: '역전재판', result: '장수 시리즈', device: '증언을 추궁하고 증거로 모순 지적', ours: '지시의 방: 추궁과 증거 제시' },
  { game: 'Return of the Obra Dinn', result: '추리 게임의 기준작', device: '정답이 모여야 한꺼번에 확정', ours: '환각의 방: 맞은 건수만 알림' },
  { game: 'Wordle', result: '한 달 새 30만 명에서 200만 명 이상', device: '정답을 드러내지 않는 결과 공유', ours: '탈출 결과를 별점 카드로 복사' },
  { game: 'Tensor Trust', result: '공격 56만 건, 방어 11만 건이 연구 데이터가 됨', device: '플레이어끼리 공격과 방어. 판정은 문자열 비교', ours: '문지기의 방 (확장). 판정은 코드' },
  { game: 'Lakera Gandalf', result: '같은 장르의 영어 게임', device: 'AI가 지키는 암호를 말로 뚫기. 보안 한 주제', ours: '방마다 다른 LLM 개념, 학습 효과 측정' },
]

// 사용성 개선 사례. 실제로 겪고 고친 것만 적는다.
const UX_CASES: { when: string; problem: string; fix: string }[] = [
  {
    when: '12월 3일 그림·영상 작업 뒤',
    problem: '인트로와 엔딩 영상에는 본관 문지기 셋과 관장 AI만 나오는데, 탈출에는 별관 두 방까지 필요해 이야기와 게임 구성이 어긋남',
    fix: '본관 세 방과 정문으로 탈출. 정문 암호는 본관 세 단서로 만드는 세 자리. 별관 두 방은 탈출 뒤에 열리는 추가 방으로 분리. 하드 모드를 기본으로 하고, 별관은 들어서자마자 1단계부터 시작해 본관보다 무섭게',
  },
  {
    when: '11월 27일 두 번째 점검',
    problem: '환각·서가·온도·문지기의 방과 정문은 PC에서 장면과 판정 영역이 한 화면에 들어오지 않고, 다음 수 안내가 맨 아래에 있어 플레이 중에 보이지 않음. 모바일 이용 흐름 표시줄은 두 줄',
    fix: '넓은 화면(1200px 이상)에서는 방마다 장면, 판정, 참고 자료의 세 칸으로 배치해 1366x768 한 화면에 수용. 다음 수 안내는 PC에서 스크롤을 따라오는 오른쪽 칸 맨 위, 모바일에서는 단추 바로 아래로 이동. 환각의 방 설명 목록은 번호와 처리 상태만 한 줄로 축소. 모바일 이용 흐름 표시줄은 한 줄로 두고 지금 단계가 보이게 자동으로 옆으로 이동',
  },
  {
    when: '11월 27일 PC·모바일 전체 점검',
    problem: 'PC에서 장면, 대화창, 단추가 한 화면에 들어오지 않아 누를 때마다 스크롤이 필요. 아래쪽에서 판정할 때 오른쪽 기록 카드가 화면 밖. 모바일 심문 장면에서 도 씨의 머리가 잘림',
    fix: '방 안에서는 안내 상자를 접고 방 제목부터 보이게 스크롤. 문지기 줄을 낮추고 덜 쓰는 선택지는 나란히 배치. 오른쪽 칸은 스크롤을 따라오게 고정. 지도는 본관 셋·별관 둘로 줄 배치. 모바일은 임무 단계를 한 줄로 줄이고 심문 장면 세로 확대. 한글이 낱말 가운데에서 줄바꿈되지 않게 처리',
  },
  {
    when: '11월 27일 하드 모드',
    problem: '공포 요소를 반기는 사람과 꺼리는 사람이 함께 플레이',
    fix: '일반·하드 모드로 분리. 하드 모드에서만 모순을 하나 잡을 때마다 도 씨가 한 단계씩 무섭게 변하고(처음에는 틀릴수록 변하게 했으나, 잘 푸는 사람은 변화를 볼 수 없어 변경), 표정은 단서로 읽히게 유지. 문제와 음악은 두 모드가 동일',
  },
  {
    when: '11월 27일 직접 플레이 뒤',
    problem: '다섯 방을 다 풀고 정문에 가도 암호에는 본관 세 방의 단서만 쓰여, 별관 두 방이 탈출과 따로 놂',
    fix: '온도의 방과 문지기의 방도 나올 때 단서를 수첩에 기록. 정문은 다섯 방을 모두 통과해야 나타나고, 암호는 다섯 단서를 모두 쓰는 다섯 자리로 변경 (12월 3일에 본관 세 단서의 세 자리로 다시 변경)',
  },
  {
    when: '6주차 (11월 26일)',
    problem: '뚫는 역할만 있어 방어를 설계해 볼 기회가 없고, temperature는 글로만 설명',
    fix: '별관 방 두 개 추가. 온도의 방은 다이얼을 돌려 같은 질문을 세 번씩 물어 차이를 직접 확인. 문지기의 방은 플레이어가 지시문을 쓰고 검사 장치를 겹쳐 공격을 막되 정상 질문에는 답하게 함',
  },
  {
    when: '11월 26일 Gemini 연결 뒤',
    problem: '도 씨의 답이 천편일률적',
    fix: '사람됨과 기분, 앞서 오간 말을 지시문에 넣어 대화가 이어지게 함. 추궁과 서류 제시의 반응도 모델이 작성',
  },
  {
    when: '11월 25일 교수님 의견 뒤',
    problem: '글을 읽고 단추를 누르는 화면이라 방탈출에 들어와 있다는 느낌이 약함',
    fix: '인트로 영상 추가. 방을 눌러 뒤지는 장면과 아래쪽 대화창 방식으로 본관 방 세 개와 정문 개편. 동그란 초상 대신 상반신 그림을 장면 안에 배치',
  },
  {
    when: '11월 20일 제목 변경 뒤',
    problem: '미술관인데 그림이 없고, 글만 읽어야 해서 무슨 일이 일어났는지 한눈에 들어오지 않음',
    fix: '작품 그림, 문지기 세 명의 표정 변화, 책장과 책 넘기는 움직임 추가. 서가의 방은 전달된 문서와 잘린 문서를 책장에 바로 표시',
  },
  {
    when: '11월 20일 방탈출 첫 판',
    problem: '방마다 행동 한 번으로 끝나 너무 단순함',
    fix: '성공한 게임 7종을 벤치마킹해 방을 여러 단계로 나누고, 세 방의 단서를 조합하는 정문 자물쇠 추가',
  },
  {
    when: '11월 18일 첫 시험 플레이',
    problem: '화면에 들어갔지만 무엇을 물어야 하는지, 목적이 무엇인지 알 수 없음',
    fix: '임무 문장, 단계 표시, 방금 답변에 따른 다음 수 안내, 힌트 추가. 이어서 목표가 분명한 방탈출 구조로 변경',
  },
]


const LINKS: { label: string; url: string }[] = [
  { label: 'GitHub 저장소', url: REPO_URL },
  { label: '서비스 웹 주소 (React, 팀 페이지)', url: IDEA_URL },
  { label: '게임 주소', url: GAME_URL },
  { label: 'Swagger UI 주소 (FastAPI /docs)', url: SWAGGER_URL },
  { label: '분석 페이지', url: `${IDEA_URL}/stats` },
  { label: 'MCP 서버 주소', url: `${API_URL}/mcp` },
]

export default function Detail() {
  return (
    <>
      <div className="top">
        <div className="wrap">
          <span className="mono brand">
            환각 미술관<span className="course"> · 상세 자료 · 금융빅데이터분석실습</span>
          </span>
          <nav aria-label="페이지 구역">
            <a href="#benchmark">벤치마킹</a>
            <a href="#ux">사용성</a>
            <a href="#architecture">구조</a>
            <a href="#trials">시행착오</a>
            <a href="#quality">성능·보안</a>
            <a href="#media">비주얼·음성</a>
            <a href="#checklist">강의 조건</a>
            <a href="#plan">일정</a>
            <a href="/">팀 페이지</a>
            <a href="/stats">분석</a>
            <a href="/game" className="nav-game">
              게임 하기
            </a>
          </nav>
        </div>
      </div>

      <header className="page-head">
        <div className="wrap">
          <div className="eyebrow">환각 미술관 · 8주차 기말 발표 상세 기록</div>
          <h1>상세 자료</h1>
          <p>
            발표는 <a href="/">팀 페이지</a>로 진행. 여기에는 그 페이지에서 줄인 벤치마킹, 사용성 개선 기록 전체, 시스템 설계,
            시행착오 전체, 강의 조건 대조표를 모음
          </p>
        </div>
      </header>

      <main>
        <section id="benchmark">
          <div className="wrap">
            <div className="sec-head">
              <div className="eyebrow">Needs·아이디어 · 벤치마킹</div>
              <h2>성공한 게임에서 가져온 장치</h2>
            </div>
            <div className="tablewrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>게임</th>
                    <th>성과</th>
                    <th>깊이를 만드는 장치</th>
                    <th>우리 게임에 옮긴 것</th>
                  </tr>
                </thead>
                <tbody>
                  {BENCHMARKS.map((b) => (
                    <tr key={b.game}>
                      <td data-label="게임">{b.game}</td>
                      <td data-label="성과">{b.result}</td>
                      <td data-label="장치">{b.device}</td>
                      <td data-label="우리 게임">{b.ours}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="ux">
          <div className="wrap">
            <div className="sec-head">
              <div className="eyebrow">UI/UX · 사용성</div>
              <h2>사용성 설계와 고친 기록</h2>
            </div>
            <div className="cols">
              <div className="card">
                <h3>사용성 설계</h3>
                <ul>
                  <li>처음 온 사람도 헤매지 않게 임무, 지금 단계, 다음 수, 힌트를 방마다 표시</li>
                  <li>PC와 모바일에서 같은 기능 제공. 모바일에서는 표가 카드로 바뀌고, 그림 속 물건을 단추로도 선택</li>
                  <li>버튼은 손가락으로 누르기 쉬운 크기(44px 이상), 입력 글자는 화면이 확대되지 않는 16px</li>
                  <li>서버가 답하지 못해도 멈추지 않고 정해진 대본으로 이어짐</li>
                  <li>새로고침해도 통과한 방과 퀴즈 기록 유지</li>
                  <li>소리는 선택 사항. 글만으로 모든 기능 사용 가능. 형광등 깜빡임은 끄기 가능</li>
                </ul>
              </div>
              <div className="card">
                <h3>사용성 개선 사례</h3>
                <ul>
                  {UX_CASES.map((c) => (
                    <li key={c.when}>
                      <b>{c.when}</b> {c.problem}. {c.fix}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <h3 className="sub-h" id="ux-fixes">
              직접 플레이하며 고친 것 전체 ({UX_FIXES.length}건)
            </h3>
            <p className="sub-note">{UX_FIXED_ON}에 PC와 모바일로 끝까지 플레이하며 불편했던 점과 고친 내용. 12월 13일 이후 건은 다른 사람이 플레이하고 준 의견 반영. 팀 페이지에는 이 가운데 대표 사례만 실음</p>
            <div className="tablewrap">
              <table className="stack fixes">
                <thead>
                  <tr>
                    <th>대상</th>
                    <th>불편했던 점</th>
                    <th>고친 것</th>
                  </tr>
                </thead>
                <tbody>
                  {UX_FIXES.map((f) => (
                    <tr key={f.target}>
                      <td data-label="대상">{f.target}</td>
                      <td data-label="불편했던 점">{f.problem}</td>
                      <td data-label="고친 것">{f.fix}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="architecture">
          <div className="wrap">
            <div className="sec-head">
              <div className="eyebrow">시스템 설계</div>
              <h2>구조와 스택</h2>
            </div>
            <div className="arch" aria-label="시스템 구조">
              <div className="node">
                <b>React</b>
                <small>Vercel · 수장고 지도, 방, 퀴즈, 분석 페이지, 팀 페이지</small>
              </div>
              <span className="arr">→</span>
              <div className="node">
                <b>FastAPI</b>
                <small>Render · 방 규칙, 검색, LLM 호출, 판정, 로그</small>
              </div>
              <span className="arr">→</span>
              <div className="node">
                <b>Gemini API</b>
                <small>문지기 답변 생성, 임베딩</small>
              </div>
              <span className="arr">↔</span>
              <div className="node">
                <b>PostgreSQL + pgvector</b>
                <small>Supabase · 로그, 퀴즈 응답, 방 문서 임베딩</small>
              </div>
            </div>
            <div className="cols">
              <div className="card">
                <h3>요청 한 건의 처리 순서</h3>
                <ol>
                  <li>길이 검사, 주소당 요청 수 검사</li>
                  <li>발표자 암호 확인과 모델 호출 한도 확인. 한도를 넘으면 정해진 대본으로 답변</li>
                  <li>서가의 방: 검색어 임베딩, pgvector에서 가까운 문서 검색, 앞의 3건 선택</li>
                  <li>Gemini 호출. 도 씨는 대화 이력과 함께, 고 선생은 받은 문서와 함께</li>
                  <li>코드 검사. 암호 유출 판정, 근거 번호와 숫자 검사. 걸리면 정해진 답으로 교체</li>
                  <li>응답 후 로그 저장</li>
                </ol>
              </div>
              <div className="card">
                <h3>API</h3>
                <ul>
                  <li>
                    <span className="mono">POST /rooms/1/press</span>, <span className="mono">/present</span> 진술 추궁과 서류 제시
                  </li>
                  <li>
                    <span className="mono">POST /interrogate</span>, <span className="mono">/evidence</span> 지시의 방 질문과 암호 판정
                  </li>
                  <li>
                    <span className="mono">POST /rooms/2/check</span> 검수 결과에서 맞은 건수 반환
                  </li>
                  <li>
                    <span className="mono">POST /rooms/3/ask</span> 임베딩 검색 뒤 상위 3건으로 사서가 답변
                  </li>
                  <li>
                    <span className="mono">POST /rooms/3/check</span>, <span className="mono">/final/check</span> 비상문과 정문 암호 판정
                  </li>
                  <li>
                    <span className="mono">POST /rooms/4/ask</span> 같은 질문을 temperature를 바꿔 세 번 호출. <span className="mono">/rooms/4/check</span> 기록 자물쇠 판정
                  </li>
                  <li>
                    <span className="mono">POST /rooms/5/run</span> 플레이어의 지시문으로 공격 네 건과 정상 질문 한 건을 시험하고 코드로 판정
                  </li>
                  <li>
                    <span className="mono">POST /track</span> 퀴즈 응답과 방 통과 기록 저장. <span className="mono">GET /stats</span> 분석 페이지용 집계
                  </li>
                  <li>
                    <span className="mono">GET /health</span> 서버 상태. <span className="mono">/mcp</span> MCP 서버 (읽기 전용 도구 다섯 개)
                  </li>
                  <li>
                    <a href={SWAGGER_URL}>Swagger UI</a>에서 전체 목록 확인
                  </li>
                </ul>
              </div>
              <div className="card">
                <h3>속도·비용·보안</h3>
                <ul>
                  <li>API 키는 Render 환경변수와 GitHub Secrets에만 보관. Git에 올리지 않음</li>
                  <li>
                    질문 하나에 1초 안팎, 서가 검색 1.4초 (11월 27일, 배포 서버 실측. <a href="#quality">아래 표</a>). 서버가 새로 뜬 뒤의 첫 요청도 1.4초 (고치기 전
                    6.8초). 잠든 서버가 깨어나는 데 걸리는 1분 안팎은 Render 무료 등급의 한계로, 그동안은 대본으로 답변
                  </li>
                  <li>온도의 방만 temperature를 받는 Gemini 3.1 Flash-Lite 사용. 다른 방의 3.5 Flash-Lite는 temperature를 무시하기 때문</li>
                  <li>질문 300자, 대화 이력 여섯 쌍, 서버의 하루 생성 호출 250회(온도의 방은 따로 600회), 임베딩 1,000회 제한</li>
                  <li>무료 등급으로 운영. 발표자 화면이 접속해 있는 동안만 방문자의 호출을 1분 6회로 제한</li>
                  <li>유료로 바꿀 경우 질문 5,000회에 약 $5.6 추정. 가격표 단가에 질문 1회 입력 1,200토큰·출력 300토큰을 가정한 값으로, 실측하지 않음</li>
                  <li>
                    대본에 든 정답: 화면 코드와 다른 묶음으로 나눠 서버가 답하지 못할 때만 내려받음. 주소를 알면 내려받을 수 있다는 한계는 남음. 시연이
                    끊기지 않게 하려고 받아들인 것으로, 점수나 보상이 걸린 서비스라면 대본을 빼야 함
                  </li>
                </ul>
              </div>
              <div className="card">
                <h3>오답이 나왔을 때의 대응 설계</h3>
                <ul>
                  <li>문이 열리는지와 암호가 새었는지는 코드가 판정</li>
                  <li>사서의 답에 받은 문서에 없는 네 자리 숫자가 있거나 받지 않은 문서를 근거로 대면 정해진 답으로 교체하고 화면에 이유 표시</li>
                  <li>아직 들키지 않은 사실과 인정하기 전의 암호는 도 씨의 지시문에 넣지 않음</li>
                  <li>환각의 방의 지어낸 설명은 미리 정해 둠. 맞은 건수만 알려 주어 찍어서 통과하는 것을 방지</li>
                  <li>모델이 12초 안에 답하지 못하거나 한도를 넘으면 그 요청만 정해진 대본으로 답변. 화면 위쪽에 서버 상태 표시</li>
                  <li>임베딩을 쓸 수 없으면 낱말 검색으로, DB를 쓸 수 없으면 서버 메모리 검색으로 전환</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="trials">
          <div className="wrap">
            <div className="sec-head">
              <div className="eyebrow">검증과 수정 · 시행착오</div>
              <h2>실제 모델에 붙여 보니 계획과 달랐던 것 전체 ({TRIALS.length}건)</h2>
              <p>
                기대와 결과가 달랐던 것만 기록. <a href="/#trials">팀 페이지</a>에는 이 가운데 대표 사례만 실음. 숫자의 원본은 저장소의{' '}
                <a href={`${REPO_URL}/tree/main/data`}>data 폴더</a>
              </p>
            </div>
            <div className="trials">
              {TRIALS.map((t, i) => (
                <article className="card trial" key={t.topic}>
                  <h3>
                    <span className="mono">{String(i + 1).padStart(2, '0')}</span> {t.topic}
                  </h3>
                  <dl>
                    <dt>기대</dt>
                    <dd>{t.expected}</dd>
                    <dt>실제</dt>
                    <dd>{t.happened}</dd>
                    <dt>고친 것</dt>
                    <dd>{t.fix}</dd>
                    <dt>배운 것</dt>
                    <dd className="learned">{t.learned}</dd>
                  </dl>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="quality">
          <div className="wrap">
            <div className="sec-head">
              <div className="eyebrow">성능·보안</div>
              <h2>응답 속도 실측과 보안 점검</h2>
              <p>
                {QA_CHECKED_ON}에 배포한 서버를 실제로 불러 잰 값과 점검 결과. 측정 스크립트와 원자료는 저장소의 experiments/와 data/perf/에 보관
              </p>
            </div>

            <h3 className="sub-h">응답 속도</h3>
            <p className="sub-note">
              GitHub Actions 러너에서 배포 서버(Render 싱가포르)로 요청. 화면이 기다린 시간의 중앙값(최소~최대)과, 그중 모델이 쓴 시간. 서버가
              요청마다 모델·임베딩·DB 시간을 나눠 기록 (Server-Timing 헤더). 측정 요청은 플레이 기록에서 제외
            </p>
            <div className="tablewrap">
              <table className="stack fixes">
                <thead>
                  <tr>
                    <th>요청</th>
                    <th>기다린 시간</th>
                    <th>모델</th>
                    <th>비고</th>
                  </tr>
                </thead>
                <tbody>
                  {PERF_ROWS.map((r) => (
                    <tr key={r.what}>
                      <td data-label="요청">{r.what}</td>
                      <td data-label="기다린 시간">{r.wait}</td>
                      <td data-label="모델">{r.model}</td>
                      <td data-label="비고">{r.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card gap-top">
              <h3>측정에서 알게 된 것</h3>
              <ul>
              <li>고치기 전: 새로 뜬 서버의 첫 질문 6.8초(모델 1.3초), 첫 검색 5.0초. 모델 라이브러리를 처음 쓸 때 읽던 것이 원인. 서버가 뜰 때 읽게 고친 뒤 1.4초와 1.2초</li>
              <li>DB는 요청마다 새로 연결해도 0.04초. 느린 원인이 아니어서 그대로 둠</li>
              <li>
                온도의 방: temperature가 답을 바꾸는지 모델별로 여섯 번씩 물어 서로 다른 제목 수 비교. 3.5 Flash-Lite는 온도 0에서 4가지, 2에서 5가지(무시).
                3.1 Flash-Lite는 온도 0에서 1가지, 1에서 4가지(반영). 3.1 Flash-Lite는 밤 시간에 한 번에 0.5~9초, 5번에 1~2번 실패. 3 Flash 미리보기는
                0.7초로 빠르지만 1분 5회 한도, 2.5 Flash-Lite는 종료
              </li>
              <li>온도의 방은 네 번 물어 먼저 온 세 답을 사용. 대본은 온도가 높을 때 조건을 벗어나는 답까지 흉내 낸 것으로, 실제 모델은 온도 2에서도 조건을 지킴</li>
              <li>한계: 측정은 하루 저녁, 요청 수십 건. 무료 등급은 시간대에 따라 속도와 실패율이 달라짐</li>
              </ul>
            </div>

            <h3 className="sub-h">보안 점검</h3>
            <div className="tablewrap">
              <table className="stack fixes">
                <thead>
                  <tr>
                    <th>항목</th>
                    <th>확인한 것</th>
                    <th>남은 한계</th>
                  </tr>
                </thead>
                <tbody>
                  {SECURITY_CHECKS.map((c) => (
                    <tr key={c.item}>
                      <td data-label="항목">{c.item}</td>
                      <td data-label="확인한 것">{c.result}</td>
                      <td data-label="남은 한계">{c.limit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="media">
          <div className="wrap">
            <div className="sec-head">
              <div className="eyebrow">만든 것과 하지 않은 것</div>
              <h2>비주얼·음성·음악과 개발 도구</h2>
            </div>
            <div className="tablewrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>요소</th>
                    <th>지금 게임</th>
                    <th>하지 않은 것</th>
                    <th>쓴 도구</th>
                  </tr>
                </thead>
                <tbody>
                  {MEDIA.map((m) => (
                    <tr key={m.item}>
                      <td data-label="요소">{m.item}</td>
                      <td data-label="지금">{m.now}</td>
                      <td data-label="하지 않은 것">{m.next}</td>
                      <td data-label="쓴 도구">{m.tool}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="checklist">
          <div className="wrap">
            <div className="sec-head">
              <div className="eyebrow">강의 자료 대조</div>
              <h2>팀 프로젝트 조건 대조표</h2>
              <p>강의계획서와 「퀴즈 및 팀 프로젝트 안내」에 적힌 조건을 하나씩 옮기고 우리 진행 상황을 맞춰 기재</p>
            </div>
            <div className="tablewrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>강의 조건</th>
                    <th>우리 진행 상황</th>
                    <th>현재</th>
                  </tr>
                </thead>
                <tbody>
                  {CONDITIONS.map((c) => (
                    <tr key={c.condition}>
                      <td data-label="강의 조건">{c.condition}</td>
                      <td data-label="진행 상황">{c.plan}</td>
                      <td data-label="현재">
                        <Pill kind={c.status}>{c.statusText}</Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className="sub-h">평가 항목별로 보여 줄 것</h3>
            <div className="tablewrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>평가 항목</th>
                    <th className="num">배점</th>
                    <th>8주차에 설명하거나 시연할 내용</th>
                  </tr>
                </thead>
                <tbody>
                  {GRADING.map((g) => (
                    <tr key={g.item}>
                      <td data-label="평가 항목">{g.item}</td>
                      <td className="num" data-label="배점">
                        {g.weight}
                      </td>
                      <td data-label="보여 줄 것">{g.show}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="plan">
          <div className="wrap">
            <div className="sec-head">
              <div className="eyebrow">진행 경과</div>
              <h2>일정</h2>
            </div>
            <div className="tablewrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>주차</th>
                    <th>수업 주제</th>
                    <th>내용</th>
                  </tr>
                </thead>
                <tbody>
                  {SCHEDULE.map((s) => (
                    <tr key={s.week}>
                      <td className="num" data-label="주차">
                        {s.week}
                      </td>
                      <td data-label="수업 주제">{s.topic}</td>
                      <td data-label="내용">{s.done}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="cols gap-top">
              <div className="card">
                <h3>발표 자료에 넣을 주소</h3>
                <ul>
                  {LINKS.map((l) => (
                    <li key={l.label}>
                      {l.label}
                      {': '}
                      <a href={l.url}>{l.url}</a>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="card">
                <h3>기능 우선순위와 결과</h3>
                <ul>
                  <li>여유가 있을 때만 하기로 한 것: 게임 안 문지기 목소리는 정해진 대사 27줄 녹음 완료. 방마다 다른 효과음은 미적용</li>
                  <li>끝까지 지킬 것: 본관 방 3개와 정문, 별관 방 2개, 코드 판정, 로그, 퀴즈, 분석 페이지, 배포. 모두 완료</li>
                  <li>실패한 실험은 원인과 개선 과정을 팀 페이지의 시행착오 구역에 기록</li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <p>
            <b>출처</b>
          </p>
          <ul>
            <li>강의 자료: 「금융빅데이터분석실습 강의계획서」, 「퀴즈 및 팀 프로젝트 안내」, 3주차 교재 11, 4주차 워크북과 교재 12</li>
            <li>
              <a href="https://www.lakera.ai/blog/gandalf-agent-breaker">Lakera, Gandalf: Agent Breaker</a>
            </li>
            <li>
              <a href="https://huggingface.co/datasets/Lakera/mosscap_prompt_injection">
                Lakera Mosscap 프롬프트 공격 데이터셋 (Hugging Face)
              </a>
            </li>
            <li>
              <a href="https://www.lakera.ai/news/defcon-welcomes-mosscap-lakeras-ai-security-game-to-tackle-top-llm-vulnerabilities">
                Lakera 보도자료: OWASP LLM Top 10의 프롬프트 인젝션 순위 언급
              </a>
            </li>
            <li>
              벤치마킹 수치:{' '}
              <a href="https://www.engadget.com/indie-favorite-papers-please-has-sold-5-million-copies-171537016.html">Engadget (Papers, Please)</a>,{' '}
              <a href="https://killscreen.com/listening-her-story-looking-right-questions">Kill Screen (Her Story)</a>,{' '}
              <a href="https://filmstories.co.uk/?p=83249">Film Stories (Obra Dinn)</a>,{' '}
              <a href="https://pressbooks.cuny.edu/inspire/part/the-wordle-effect-how-five-letters-changed-the-internet/">CUNY (Wordle)</a>,{' '}
              <a href="https://proceedings.iclr.cc/paper_files/paper/2024/hash/519c51529c3544b3430bd8b17d400365-Abstract-Conference.html">
                ICLR 2024 (Tensor Trust)
              </a>
            </li>
            <li>
              <a href="https://ai.google.dev/gemini-api/docs/pricing">Gemini API 가격표</a>. 2026-11-18 확인. Gemini 3.5
              Flash-Lite 유료 단가는 100만 토큰당 입력 $0.30, 출력 $2.50. 비용 추정은 질문 1회에 입력 1,200토큰, 출력
              300토큰 가정
            </li>
          </ul>
        </div>
      </footer>
    </>
  )
}