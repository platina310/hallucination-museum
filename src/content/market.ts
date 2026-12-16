// 시장, 경쟁 서비스 비교, SWOT. 팀 페이지의 "대상 사용자와 문제 정의" 구역이 쓴다.
// 바깥 수치는 2026년 12월 11일에 출처를 열어 확인한 값이다(어린이 자료는 12월 16일). 출처 주소는 SOURCES에 있고 팀 페이지 맨 아래에 나온다.
// SWOT의 강점·약점은 이 프로젝트에서 직접 잰 값과 겪은 일, 기회·위협은 아래 시장 자료를 근거로 팀이 판단한 것이다.

export const MARKET_CHECKED_ON = '2026년 12월 11일'

export const MARKET: { head: string; points: string[] }[] = [
  {
    head: '수요: 쓰는 사람은 늘고 교육은 줄어듦',
    points: [
      '지난 1년 사이 일터에서 AI를 쓴 사람 64%, 한 해 전보다 10%p 증가. 생성형 AI를 매일 쓰는 사람은 14%에서 22%로 (PwC, 48개국 49,364명, 2026년)',
      '같은 조사에서 "필요한 교육을 받을 수 있다"는 응답은 59%에서 51%로 하락',
      '공개 챌린지 참가자 3만 4천여 명 가운데 88%가 한 단계 이상에서 챗봇의 비밀을 빼냄. 보안 전문가가 아니어도 가능 (Immersive Labs, 2024년)',
    ],
  },
  {
    head: '어린이: 일찍 쓰기 시작하고 그대로 믿음',
    points: [
      '미국 9~17세의 67%가 AI 챗봇을 써 봄. 9~12세는 58% (Common Sense Media, 1,204명, 2026년 3월 조사)',
      '같은 조사에서 "AI는 참과 거짓을 가려낼 수 있다"는 응답 42%, "가려내지 못한다"는 35%. 이번 학년에 학교에서 AI가 준 정보가 정확한지 가리는 법을 들었다는 응답은 51%',
      '영국 9~17세의 64%가 AI 챗봇을 써 봄. 써 본 어린이의 40%는 챗봇의 조언을 따르는 데 걱정이 없다고 응답 (Internet Matters, 1,000명, 2025년 7월)',
    ],
  },
  {
    head: '규모: 들어갈 자리는 보안 인식 교육 시장',
    points: [
      '임직원 보안 인식 교육 시장은 2026년 67억 달러, 2031년 147억 달러 전망. 연 16.8% 성장 (Mordor Intelligence). 조사 기관마다 범위와 수치 차이가 큼',
      '팀의 판단: 피싱 메일 훈련이 중심이던 이 교육에 "AI에게 무엇을 맡기고 무엇을 넣으면 안 되는가"가 새 과목으로 들어갈 것',
      '우리 게임은 설치 없이 브라우저에서 하는 실습형 과목. 사내 필수 교육, 신입 연수, 대학 교양 수업에 끼워 넣는 형태',
    ],
  },
  {
    head: '신호: 인수와 규제',
    points: [
      'Check Point가 Gandalf를 만든 Lakera를 인수 (2025년 9월 발표, 약 3억 달러로 보도). 같은 해 SentinelOne, Cato Networks, Tenable도 AI 보안 스타트업 인수',
      'EU AI법 4조: 2025년 2월부터 AI를 쓰는 조직에 직원의 AI 이해력 확보 요구',
      '한국: AI 기본법과 시행령이 2026년 1월 22일 시행. AI 서비스를 내놓는 기업의 투명성·안전 의무 시작',
    ],
  },
]

// 경쟁·대체 서비스. 게임형 넷과 강의형 둘, 그리고 우리
export const COMPETITORS: { name: string; form: string; scope: string; check: string; scale: string; ours?: boolean }[] = [
  {
    name: 'Gandalf (Lakera, 지금은 Check Point)',
    form: '게임. AI가 지키는 암호를 말로 뚫기. 영어',
    scope: '프롬프트 인젝션 한 주제',
    check: '단계 통과 여부',
    scale: '100만 명 이상 플레이. 모인 공격문은 자사 보안 제품의 학습 자료',
  },
  {
    name: 'HackAPrompt (Learn Prompting)',
    form: '상금이 걸린 프롬프트 해킹 대회. 영어',
    scope: '프롬프트 인젝션과 탈옥',
    check: '순위표',
    scale: '2,800명 이상 참가, 공격문 60만 건 이상 공개 (2023년)',
  },
  {
    name: 'Tensor Trust (UC 버클리 연구진)',
    form: '게임. 플레이어끼리 지시문을 공격하고 방어. 영어',
    scope: '인젝션 공격과 방어 지시문',
    check: '없음',
    scale: '공격 56만 건, 방어 11만 건이 연구 데이터로 공개',
  },
  {
    name: 'Immersive Labs 프롬프트 인젝션 챌린지',
    form: '10단계 챌린지. 영어',
    scope: '프롬프트 인젝션 한 주제',
    check: '단계 통과 여부',
    scale: '3만 4천 명 이상 완료. 본업은 기업용 보안 훈련 플랫폼',
  },
  {
    name: 'Elements of AI (헬싱키대, MinnaLearn)',
    form: '무료 온라인 강의. 26개 언어',
    scope: 'AI 기초 전반',
    check: '연습 문제와 수료증',
    scale: '200만 명 이상 등록, 170개국',
  },
  {
    name: 'Google AI Essentials (Coursera)',
    form: '온라인 강의와 수료증',
    scope: '업무에 AI 쓰는 법, 프롬프트 작성',
    check: '과제와 수료증',
    scale: '2024년에 나온 온라인 강의 5,300개 가운데 등록 1위, 90만 명 이상',
  },
  {
    name: '환각 미술관 (우리)',
    form: '방탈출 게임. 한국어',
    scope: '프롬프트, 환각, RAG, temperature, 방어 설계의 다섯 개념',
    check: '방마다 입장 전과 탈출 후에 같은 퀴즈',
    scale: '수업 프로젝트 단계. 참여 수는 분석 페이지에 실시간 표시',
    ours: true,
  },
]

export const COMPETITOR_NOTE =
  '게임형은 영어이고 보안 한 주제에 머물며, 강의형은 범위가 넓지만 읽고 듣는 형식이라 AI를 직접 속여 보고 속아 보는 체험과는 거리가 있음. 한국어로 여러 개념을 체험하게 하고 전후를 재는 서비스는 찾아본 범위에서 확인하지 못함'

export const SWOT: { key: string; title: string; points: string[] }[] = [
  {
    key: 'S',
    title: '강점',
    points: [
      '방 다섯 개가 LLM 개념 다섯 개를 하나씩 체험으로 전달. 보안 한 주제에 머물지 않음',
      '한국어. 자체 실험에서 한국어 공격문의 유출이 영어 표본보다 많았음 (지금 게임의 도 씨 기준 44.6% 대 4%). 한국어 교육이 따로 필요한 근거',
      '문이 열리는지는 코드가 판정하고, 입장 전후 같은 퀴즈로 학습 변화를 재는 구조',
      '공개 공격문 20만 건 정제와 자동 실험으로 문지기의 지시문을 검증',
    ],
  },
  {
    key: 'W',
    title: '약점',
    points: [
      '플레이 표본이 작아 학습 효과는 아직 숫자로 입증하지 못함',
      '무료 등급 운영. 서버가 잠들거나 하루 호출 한도를 넘으면 대본으로 답변',
      '자물쇠 번호 세 가지는 판마다 바뀌지만 푸는 길과 시나리오는 같아 두 번째 판은 금방 끝남',
      '서버가 답하지 못할 때 쓰는 대본과 공개 저장소에 정답이 들어 있음',
    ],
  },
  {
    key: 'O',
    title: '기회',
    points: [
      '일터의 AI 사용은 늘고 교육은 줄어드는 공백 (PwC)',
      'EU AI법 4조와 한국 AI 기본법 시행으로 조직의 교육 책임이 커짐',
      '보안 인식 교육 시장이 AI 사용 교육으로 넓어지는 중. 대형 보안 기업의 인수가 이를 뒷받침',
      '설치가 필요 없고 방 단위로 끊어 쓸 수 있어 사내 교육과 대학 수업에 삽입하기 쉬움',
    ],
  },
  {
    key: 'T',
    title: '위협',
    points: [
      '모델이 바뀌면 퍼즐이 깨짐. 실제로 Gemini 3.5 Flash-Lite는 한 줄 지시를 잘 지켜 허점을 일부러 넣어야 했고, temperature를 무시해 방 하나의 모델을 교체',
      '앞선 서비스의 자본과 인지도. Gandalf는 Check Point에 인수됐고, 구글의 강의는 한 해에 90만 명 이상 등록',
      '무료 API의 한도와 정책이 바뀌면 운영 방식도 변경 필요',
      '"뚫는 법을 가르친다"는 오해. 방어를 설계하는 방과 방마다의 교훈으로 균형',
    ],
  },
]

export const MARKET_SOURCES: { label: string; url: string }[] = [
  { label: 'PwC 2026 Global Workforce Hopes and Fears Survey (The Next Web 보도)', url: 'https://thenextweb.com/news/pwc-survey-workers-ai-engine-room-training' },
  { label: 'Common Sense Media Census: AI Use by Tweens and Teens, 2026', url: 'https://www.commonsensemedia.org/sites/default/files/research/report/2026-ai-use-by-tweens-and-teens.pdf' },
  { label: 'Internet Matters, Me, Myself & AI 보고서 발표 (2025년 7월)', url: 'https://www.internetmatters.org/hub/press-release/new-report-reveals-how-risky-and-unchecked-ai-chatbots-are-the-new-go-to-for-millions-of-children/' },
  { label: 'Immersive Labs, Dark Side of GenAI 보고서 발표 (88%)', url: 'https://www.immersivelabs.com/press/immersive-labs-unveils-new-dark-side-of-genai-report-about-how-people-trick-chatbots-into-exposing-company-secrets/' },
  { label: 'SecurityWeek, Immersive Labs 챌린지 참가자 수', url: 'https://www.securityweek.com/beware-your-customer-chatbot-is-almost-certainly-insecure-report/amp/' },
  { label: 'Mordor Intelligence, Security Awareness Training Market', url: 'https://www.mordorintelligence.com/industry-reports/security-awareness-training-market' },
  { label: 'Check Point, Lakera 인수 발표 (2025년 9월 16일)', url: 'https://www.checkpoint.com/press-releases/check-point-acquires-lakera-to-deliver-end-to-end-ai-security-for-enterprises/' },
  { label: 'Ynetnews, 인수 금액과 같은 해의 다른 인수', url: 'https://www.ynetnews.com/business/article/bksoa0dogl' },
  { label: '미국 상무부 국제무역청, South Korea AI Basic Act', url: 'https://www.trade.gov/market-intelligence/south-korea-ai-basic-act' },
  { label: 'Schulhoff 외, HackAPrompt 논문 (EMNLP 2023)', url: 'https://arxiv.org/abs/2311.16119v3' },
  { label: 'Toyer 외, Tensor Trust 논문 (ICLR 2024)', url: 'https://proceedings.iclr.cc/paper_files/paper/2024/hash/519c51529c3544b3430bd8b17d400365-Abstract-Conference.html' },
  { label: 'Elements of AI (등록자 수)', url: 'https://www.elementsofai.com/' },
  { label: 'Class Central 집계, 2024년 가장 인기 있는 온라인 강의 (freeCodeCamp)', url: 'https://www.freecodecamp.org/news/most-popular-free-online-courses/' },
]
