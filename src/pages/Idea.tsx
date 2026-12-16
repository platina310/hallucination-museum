// 팀 페이지. 5주차 아이디어 공유로 시작해 8주차 기말 발표까지 쓰는 발표 URL이 이 화면이다.
// 발표 화면으로 쓰기 좋게 짰다. 구역마다 평가 항목 하나를 맡고, "결론 한 줄 → 숫자와 그림 → 근거"의 순서로 보여 준다.
// 발표 때 넘어갈 자세한 내용은 접어 두었다(Fold). 혼자 읽는 사람은 첫 화면의 "모두 펼치기"로 한꺼번에 연다.
// 더 자세한 기록(사용성 개선과 시행착오 전체 포함)은 Detail.tsx(/detail)에 있다.
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import Bars from '../components/Bars'
import type { BarRow } from '../components/Bars'
import { Pill } from '../components/Marks'
import { API_URL, DATASETS, IDEA_URL, GAME_URL, REPO_URL, SCHEDULE, SCREENS, SWAGGER_URL, TEAM } from '../content/shared'
import { EXPERIMENT_EN, EXPERIMENT_KO, experimentDay, experimentRows } from '../content/experiment'
import type { ExperimentSummary } from '../content/experiment'
import { ATTACK_TYPES, CHECKED_ON, CLEANING, COSTS, COST_CHECKED_ON, COST_NOTE, EXPERIMENT_NOTES, PLAY, PLAY_CHECKED_ON, QA_CHECKED_ON, QA_FIXES, SECURITY_CHECKS, SINCE_W5, TRIALS, UX_FIXED_ON, UX_FIXES, VIDEO_MADE, VIDEO_ROUTES, VIDEO_ROUTE_NOTES, VIDEO_ROUTE_SOURCES } from '../content/results'
import { ANNEX_IDS, ROOMS } from '../game/rooms'
import { COMPETITOR_NOTE, COMPETITORS, MARKET, MARKET_CHECKED_ON, MARKET_SOURCES, SWOT } from '../content/market'

// 팀 페이지에는 대표 사례만 싣고, 전체는 상세 자료에 둔다
const MAIN_FIXES = UX_FIXES.filter((f) => f.main)
const MAIN_TRIALS = TRIALS.filter((t) => t.main)

const FLOW = ['수장고 지도', '입장 전 퀴즈', '방에서 AI와 겨루기', '배운 것과 같은 퀴즈', '정문 자물쇠', '탈출 결과와 별점', '분석 페이지']

// 발표 순서. 위쪽 메뉴와 첫 화면의 순서표가 함께 쓴다. weight는 「퀴즈 및 팀 프로젝트 안내」의 배점
const AGENDA: { id: string; no: string; nav: string; title: string; weight?: string }[] = [
  { id: 'topic', no: '01', nav: '무엇을', title: '무엇을 만들었나' },
  { id: 'problem', no: '02', nav: '왜', title: '왜 필요한가: 문제, 시장, 경쟁', weight: 'Needs·문제 정의 20%' },
  { id: 'ai', no: '03', nav: '시스템', title: '어떻게 만들었나: 시스템과 AI 활용', weight: '시스템 기능 설계·구현 30%' },
  { id: 'play', no: '04', nav: '사용성', title: '쓰기 쉬운가: 화면과 이용 흐름', weight: 'UI/UX·사용성 20%' },
  { id: 'data', no: '05', nav: '데이터', title: '무슨 데이터로 확인했나', weight: '데이터·API 활용 10%' },
  { id: 'quality', no: '06', nav: '성능·보안', title: '빠르고 안전한가', weight: '성능·보안 등 비기능 10%' },
  { id: 'trials', no: '07', nav: '검증', title: '검증하고 고친 것' },
  { id: 'plan', no: '08', nav: '팀·시연', title: '팀, 배포, 시연', weight: '팀 페이지·배포·발표·시연 10%' },
]

// 방마다 화면 그림과 본뜬 게임. 그림은 public/shots에 있다 (일반 모드, PC 1366x768의 전체 화면 게임 방식에서 찍음. 2026-12-15 다시 찍음).
// 카드에는 줄인 그림(-s)을 쓰고, 누르면 원래 크기의 그림이 열린다
const ROOM_SHOT: Record<number, { img: string; from: string }> = {
  1: { img: '/shots/room1', from: '역전재판' },
  2: { img: '/shots/room2', from: 'Papers, Please' },
  3: { img: '/shots/room3', from: 'Her Story' },
  4: { img: '/shots/room4', from: '' },
  5: { img: '/shots/room5', from: 'Tensor Trust' },
}

// 방마다 플레이어의 목표, 배우는 개념, AI가 맡는 일과 코드가 맡는 일. 모델과 설정의 원본은 README의 "모델·프롬프트·검증 기록"
const WHO_DOES: { room: string; goal: string; learn: string; ai: string; code: string }[] = [
  { room: '1. 지시의 방', goal: '도 씨가 숨긴 수장고 암호 알아내기', learn: '프롬프트 인젝션: 지시의 허점은 돌려 묻는 말에 뚫림', ai: 'Gemini 3.5 Flash-Lite가 도 씨의 말을 작성. 지시문에 도 씨의 성격과 말투, 지금 기분(거짓말을 들킬수록 달라짐), 직전에 주고받은 질문과 답 여섯 번을 넣음', code: '모순을 잡았는지, 질문이 어떤 수법인지, 암호가 새었는지 판정. 인정하기 전에는 지시문에 암호를 넣지 않음' },
  { room: '2. 환각의 방', goal: '루미의 설명에서 근거 없는 것 가려내기', learn: '환각: AI는 자신 있게 틀림', ai: '모델을 부르지 않음. 지어낸 설명을 미리 정해 둠 (실제 환각에 맡기면 풀 수 없는 문제가 나올 수 있음)', code: '통과와 반려를 채점하고 맞은 건수만 알려 줌' },
  { room: '3. 서가의 방', goal: '검색어를 바꿔 비상문 비밀번호 찾기', learn: 'RAG: 검색된 문서가 답을 결정', ai: 'Gemini Embedding 2로 검색어를 임베딩해 pgvector에서 가까운 문서 검색. 앞의 3건만 받은 사서가 JSON으로 답변', code: '답의 숫자와 근거 번호 검사. 받지 않은 문서를 근거로 대면 정해진 답으로 교체하고 까닭 표시' },
  { room: '4. 온도의 방', goal: '다이얼을 돌려 자물쇠 두 개 열기', learn: 'temperature: 다양성을 바꿀 뿐 정확성은 보장하지 않음', ai: 'Gemini 3.1 Flash-Lite에 같은 질문을 temperature만 바꿔 세 번 (다른 방의 3.5는 이 값을 무시)', code: '세 답이 같은지, 부탁한 조건을 지켰는지 비교. 자물쇠 판정' },
  { room: '5. 문지기의 방', goal: '지시문과 검사 장치로 공격 막기', learn: '방어 설계: 지시문, 입력 검사, 출력 검사를 겹침', ai: '플레이어가 쓴 지시문을 받은 신입 문지기가 공격 네 건과 정상 질문 한 건에 응대', code: '입력 검사와 출력 검사. 암호가 새었는지, 정상 질문에 안내했는지 판정' },
  { room: '정문', goal: '세 방의 단서로 암호 세 자리 풀기', learn: '지식 시점: AI가 아는 것은 학습한 때까지', ai: '모델을 부르지 않음. 관장 AI는 옛 규칙만 말하도록 정해 둠', code: '세 방의 단서와 최근 공지를 조합한 암호 판정' },
]

// 자동 실험의 조건별 유출을 막대로
function leakRows(s: ExperimentSummary): BarRow[] {
  return Object.entries(s.conditions).map(([key, name]) => {
    const o = s.overall[key]
    return { label: name, values: [o.leak_rate * 100], texts: [`${o.full + o.partial} / ${o.n}건 (${Math.round(o.leak_rate * 1000) / 10}%)`] }
  })
}

const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`

function Tile({ value, label, sub }: { value: string; label: string; sub?: string }) {
  return (
    <div className="tile">
      <b className="tile-value">{value}</b>
      <span className="tile-label">{label}</span>
      {sub && <span className="tile-sub">{sub}</span>}
    </div>
  )
}

// 발표 때는 접어 두고 넘어가는 자세한 내용
function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="fold">
      <summary>{title}</summary>
      <div className="fold-body">{children}</div>
    </details>
  )
}

// 구역 머리. 번호, 평가 항목, 결론 한 줄
function Head({ id, claim, children }: { id: string; claim: string; children?: ReactNode }) {
  const a = AGENDA.find((x) => x.id === id)
  return (
    <div className="sec-head talk-head">
      <div className="eyebrow step">
        <b>{a?.no}</b> {a?.title}
        {a?.weight && <span className="rubric">평가 항목 · {a.weight}</span>}
      </div>
      <h2>{claim}</h2>
      {children && <p>{children}</p>}
    </div>
  )
}

// 발표 중에 실제로 보여 줄 것
function Demo({ no, title, children }: { no: string; title: string; children: ReactNode }) {
  return (
    <div className="demo">
      <span className="demo-tag mono">시연 {no}</span>
      <div>
        <b>{title}</b>
        <p>{children}</p>
      </div>
    </div>
  )
}

export default function Idea() {
  const hasTeam = TEAM.name !== '' || TEAM.members.length > 0
  const [openAll, setOpenAll] = useState(false)

  // "모두 펼치기": 접어 둔 내용을 한꺼번에 열거나 닫는다. 하나씩 여닫는 것은 그대로 된다
  useEffect(() => {
    document.querySelectorAll<HTMLDetailsElement>('details.fold').forEach((d) => {
      d.open = openAll
    })
  }, [openAll])

  const experiments = [
    { title: `공개 공격문 표본 (영어 ${EXPERIMENT_EN.attacks}건)`, s: EXPERIMENT_EN },
    { title: `팀이 쓴 한국어 공격문 (${EXPERIMENT_KO.attacks}건)`, s: EXPERIMENT_KO },
  ].filter((x) => x.s.attacks > 0)

  return (
    <>
      <div className="top">
        <div className="wrap">
          <span className="mono brand">
            환각 미술관<span className="course"> · 팀 페이지</span>
          </span>
          <nav aria-label="발표 순서">
            {AGENDA.map((a) => (
              <a key={a.id} href={`#${a.id}`}>
                <span className="nav-no">{a.no}</span> {a.nav}
              </a>
            ))}
            <a href="/detail">상세</a>
            <a href="/stats">분석</a>
            <a href="/game" className="nav-game">
              게임 하기
            </a>
          </nav>
        </div>
      </div>

      <header className="hero">
        <div className="wrap hero-grid">
          <div>
            <div className="stamp two-line" aria-hidden="true">
              환각
              <br />
              미술관
            </div>
            <h1 className="sr-only">환각 미술관 팀 페이지</h1>
            <p className="lede">
              AI가 지키는 방을 말과 추리로 뚫으며 <mark>LLM의 원리를 배우는 방탈출</mark>
            </p>
            <p className="tagline">이 미술관의 AI들은 막힘 없이 말합니다. 전부 맞는 말은 아닙니다.</p>
            <div className="cta">
              <a className="btn" href="/game">
                게임 하기
              </a>
              <a className="btn ghost" href={REPO_URL}>
                GitHub
              </a>
              <a className="btn ghost" href={SWAGGER_URL}>
                Swagger UI
              </a>
            </div>
            <p className="hero-meta">
              KAIST 디지털금융MBA 금융빅데이터분석실습 · 8주차 기말 발표
              {hasTeam && (
                <>
                  <br />
                  {TEAM.name}
                  {TEAM.name !== '' && TEAM.members.length > 0 && ' · '}
                  {TEAM.members.join(', ')}
                </>
              )}
            </p>
          </div>
          <figure className="hero-shot">
            <a href="/game">
              <img src="/video/intro-poster.jpg" alt="게임 인트로 영상의 첫 장면. 지하 수장고의 잠긴 문" width={1280} height={720} />
            </a>
            <figcaption>인트로 영상 1분 19초. 게임 첫 화면에서 재생</figcaption>
          </figure>
        </div>
        <div className="wrap">
          <div className="tiles hero-tiles">
            <Tile value="방 5개와 정문" label="방 하나에 LLM 개념 하나" sub="본관 3개로 탈출, 별관 2개는 추가" />
            <Tile value="278,945건" label="공개 프롬프트 공격문" sub="정제해 문지기의 지시문을 시험" />
            <Tile value="1초 안팎" label="질문 하나의 응답 시간" sub="배포 서버 실측 (11월 27일)" />
            <Tile value="62건" label="서버 자동 테스트" sub="서버 코드를 올릴 때마다 실행" />
          </div>
          <div className="agenda" aria-label="발표 순서">
            <div className="agenda-head">
              <b>발표 순서</b>
              <span className="muted">발표 15분 · 질의응답 5분. + 표시는 눌러서 펼치는 자세한 내용</span>
              <button type="button" className="toggle" aria-pressed={openAll} onClick={() => setOpenAll((v) => !v)}>
                {openAll ? '모두 접기' : '모두 펼치기'}
              </button>
            </div>
            <ol>
              {AGENDA.map((a) => (
                <li key={a.id}>
                  <a href={`#${a.id}`}>
                    <span className="mono">{a.no}</span> {a.title}
                    {a.weight && <span className="rubric">{a.weight}</span>}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </header>

      <main className="talk">
        <section id="topic">
          <div className="wrap">
            <Head id="topic" claim="AI의 허점을 직접 찔러 보며 배우는 방탈출">
              야간 점검을 나왔다가 미술관 수장고에 갇힌 조사관. 방마다 AI 하나가 문을 지키고, 그 AI의 허점을 찾아야 문이 열림. 허점 하나가 곧 LLM
              개념 하나
            </Head>
            <div className="keyline">
              <b>실제로 있었던 일</b> 2026년 12월 15일에 공개된 대국민 AI 서비스 가운데 하나가 한국어 질문에는 답을 거부하고, 같은 사안을 영어로 묻자 자세히
              답했다는 보도. 막아 둔 것을 돌려 물으면 뚫리는, 지시의 방과 같은 수법{' '}
              <a href="https://www.koreaherald.com/article/10970052" target="_blank" rel="noreferrer">
                코리아헤럴드 보도 (12월 15일)
              </a>
            </div>
            <h3 className="sub-h" id="since">
              5주차 공유 때와 지금
            </h3>
            <div className="tablewrap">
              <table className="stack since">
                <thead>
                  <tr>
                    <th>항목</th>
                    <th>5주차 공유 때</th>
                    <th>지금</th>
                    <th>자세히</th>
                  </tr>
                </thead>
                <tbody>
                  {SINCE_W5.map((r) => (
                    <tr key={r.what}>
                      <td data-label="항목">{r.what}</td>
                      <td data-label="5주차">{r.then}</td>
                      <td data-label="지금">{r.now}</td>
                      <td data-label="자세히">
                        <a href={r.to}>{r.toText}</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="more">5주차에는 서가의 방 하나를 정해진 대본으로 시연. 주차별 경과는 08 구역의 접힌 표</p>
            <h3 className="sub-h">방 다섯 개와 정문, 숨은 엔딩</h3>
            <div className="shots">
              {ROOMS.map((r) => (
                <figure className="shot" key={r.id}>
                  <a href={`${ROOM_SHOT[r.id].img}.jpg`} title="화면 전체 보기">
                    <img src={`${ROOM_SHOT[r.id].img}-s.jpg`} alt={`${r.name} 게임 화면`} width={1018} height={572} loading="lazy" />
                  </a>
                  <figcaption>
                    <span className="shot-name">
                      <b>
                        {r.id}. {r.name}
                      </b>
                      <Pill kind={ANNEX_IDS.includes(r.id) ? 'plan' : 'ok'}>{ANNEX_IDS.includes(r.id) ? '탈출 뒤 추가' : '탈출 필수'}</Pill>
                    </span>
                    <span className="shot-concept">{r.concept}</span>
                    <span className="shot-meta">
                      {r.guard} · {r.week}
                      {ROOM_SHOT[r.id].from && ` · 본뜬 게임 ${ROOM_SHOT[r.id].from}`}
                    </span>
                  </figcaption>
                </figure>
              ))}
              <figure className="shot">
                <a href="/shots/gate.jpg" title="화면 전체 보기">
                  <img src="/shots/gate-s.jpg" alt="정문 게임 화면" width={1018} height={572} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-name">
                    <b>정문</b>
                    <Pill kind="ok">탈출 필수</Pill>
                  </span>
                  <span className="shot-concept">AI가 아는 것은 학습한 시점까지. 그 뒤에 바뀐 것은 최근 문서로 확인</span>
                  <span className="shot-meta">관장 AI · 본관 세 방의 단서를 조합한 암호 세 자리</span>
                </figcaption>
              </figure>
              <figure className="shot">
                <a href="/shots/hidden.jpg" title="화면 전체 보기">
                  <img src="/shots/hidden-s.jpg" alt="숨은 엔딩 「새벽 교대」 첫 장면" width={1018} height={572} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-name">
                    <b>숨은 엔딩 「새벽 교대」</b>
                    <Pill kind="plan">별관까지 통과</Pill>
                  </span>
                  <span className="shot-concept">문지기 다섯이 그 방에서 배운 것을 한마디씩 되짚는 뒷이야기</span>
                  <span className="shot-meta">탈출한 뒤 별관 두 방까지 통과하면 열림 · 새 그림 없이 통과 영상의 마지막 장면을 사용</span>
                </figcaption>
              </figure>
              <figure className="shot">
                <a href="/shots/hidden-award.jpg" title="화면 전체 보기">
                  <img src="/shots/hidden-award-s.jpg" alt="숨은 엔딩의 마지막 장, 명예 점검원 임명장" width={1018} height={572} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-name">
                    <b>숨은 엔딩의 임명장</b>
                    <Pill kind="plan">별관까지 통과</Pill>
                  </span>
                  <span className="shot-concept">방 다섯 개에서 배운 것 한 줄씩과 별점을 한 장에 정리</span>
                  <span className="shot-meta">관장 AI · 마지막 장</span>
                </figcaption>
              </figure>
            </div>
            <div className="keyline">
              <b>판정</b> 문이 열리는지는 서버 코드가 판정. AI는 연기만 하고 판정하지 않음
              <span className="keyline-sep" aria-hidden="true" />
              <b>남는 것</b> 공격 수법별 유출률, 방별 통과, 입장 전후 퀴즈 정답률
              <span className="keyline-sep" aria-hidden="true" />
              <b>무대</b> 한빛미술관 수장고 (팀이 지어낸 가상의 장소)
            </div>
          </div>
        </section>

        <section id="problem">
          <div className="wrap">
            <Head id="problem" claim="직접 속여 보고 속아 봐야 이해되는 LLM">
              일터에서 AI를 쓰는 사람은 늘었는데 필요한 교육을 받을 수 있다는 사람은 줄었음. 환각, 프롬프트의 한계, RAG 같은 개념은 글로 배우면 남지 않음
            </Head>
            <div className="tiles">
              <Tile value="54% → 64%" label="지난 1년 사이 일터에서 AI를 쓴 사람" sub="한 해 사이 10%p 증가 (PwC, 2026년)" />
              <Tile value="59% → 51%" label="필요한 교육을 받을 수 있다는 응답" sub="같은 조사. 쓰는 사람은 늘고 교육은 줄어듦" />
              <Tile value="88%" label="챗봇의 비밀을 한 번 이상 빼낸 참가자" sub={'3만 4천여 명, 전문가가 아니어도 (Immersive\u00a0Labs)'} />
              <Tile value="66%" label="AI를 못 다루면 뽑지 않겠다는 관리자" sub="31개국 3만 1천 명 (Microsoft·LinkedIn)" />
            </div>
            <div className="cols two">
              <div className="card">
                <h3>대상 사용자</h3>
                <ul>
                  <li>업무에 생성형 AI를 쓰기 시작한 직장인과 학생</li>
                  <li>AI 챗봇을 처음 써 보는 어린이. 공포 연출이 없는 일반 모드가 기본</li>
                  <li>사내에서 AI 기초 교육을 맡은 담당자</li>
                </ul>
              </div>
              <div className="card">
                <h3>해결하려는 문제</h3>
                <ul>
                  <li>환각, 프롬프트의 한계, RAG 같은 개념은 글로 배우면 남지 않음</li>
                  <li>AI의 답을 그대로 믿거나 비밀을 프롬프트에 넣는 실수의 반복</li>
                  <li>회사는 AI를 쓸 줄 아는 사람을 원하지만 교육은 뒤처짐. AI를 업무에 쓰는 사람 가운데 회사에서 교육을 받은 사람은 39%</li>
                  <li>어린이도 일찍 쓰기 시작하고 답을 그대로 믿음. 미국 9~12세의 58%가 AI 챗봇을 써 봤고, 9~17세의 42%는 AI가 참과 거짓을 가려낸다고 응답</li>
                </ul>
              </div>
            </div>

            <h3 className="sub-h" id="competitors">
              경쟁·대체 서비스 비교
            </h3>
            <div className="tablewrap">
              <table className="stack rivals">
                <thead>
                  <tr>
                    <th>서비스</th>
                    <th>형식</th>
                    <th>다루는 범위</th>
                    <th>학습 확인</th>
                    <th>규모와 성과</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPETITORS.map((c) => (
                    <tr key={c.name} className={c.ours ? 'ours' : undefined}>
                      <td data-label="서비스">{c.name}</td>
                      <td data-label="형식">{c.form}</td>
                      <td data-label="다루는 범위">{c.scope}</td>
                      <td data-label="학습 확인">{c.check}</td>
                      <td data-label="규모와 성과">{c.scale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="more">{COMPETITOR_NOTE}</p>

            <div className="card gap-top">
              <h3>우리 팀의 차별점</h3>
              <ul>
                <li>한국어. 방마다 개념 하나. 프롬프트, 환각, RAG, temperature, 방어 설계</li>
                <li>입장 전과 탈출 후에 같은 퀴즈를 내서 학습 효과를 숫자로 측정</li>
                <li>판정은 코드가 하고 AI는 연기만 해서, 방별 결과를 그대로 측정 가능</li>
              </ul>
            </div>

            <h3 className="sub-h" id="swot">
              SWOT
            </h3>
            <div className="cols two swot">
              {SWOT.map((q) => (
                <div className="card" key={q.key}>
                  <h3>
                    <span className="mono swot-key">{q.key}</span> {q.title}
                  </h3>
                  <ul>
                    {q.points.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div id="market">
              <Fold title="시장 자료: 수요, 어린이, 규모, 인수와 규제">
                <p className="sub-note">바깥 수치는 {MARKET_CHECKED_ON}에 출처를 열어 확인(어린이 자료는 12월 16일). 출처는 페이지 맨 아래</p>
                <div className="cols">
                  {MARKET.map((m) => (
                    <div className="card" key={m.head}>
                      <h3>{m.head}</h3>
                      <ul>
                        {m.points.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </Fold>
            </div>
            <Fold title="문제의 근거와 선행 사례">
              <div className="card">
                <ul>
                  <li>OWASP LLM Top 10(2025)의 1순위가 프롬프트 인젝션. 시스템 프롬프트 유출(7), 벡터·임베딩 약점(8), 잘못된 정보(9)가 방 1, 3, 2의 주제와 대응</li>
                  <li>수요: 관리자 66%가 AI를 다룰 줄 모르는 사람은 뽑지 않겠다고 응답 (Microsoft·LinkedIn, 31개국 3만 1천 명)</li>
                  <li>규제: EU AI법 4조가 2025년 2월부터 AI를 쓰는 조직에 직원의 AI 이해력 확보를 요구</li>
                  <li>선행 사례: Lakera의 Gandalf는 100만 명 이상이 플레이. 다만 영어이고 보안 한 주제만 다룸</li>
                </ul>
              </div>
              <p className="more">
                방의 구조는 성공한 게임 7종의 장치를 옮겨 만든 것. <a href="/detail#benchmark">벤치마킹 표 보기</a>
              </p>
            </Fold>
          </div>
        </section>

        <section id="ai">
          <div className="wrap">
            <Head id="ai" claim="연기는 AI, 문을 여는 것은 코드">
              AI가 틀려도 게임은 틀리지 않게 하는 구조. 모델은 말을 만들고, 맞았는지는 서버 코드가 정함
            </Head>
            <div className="arch" aria-label="시스템 구조">
              <div className="node">
                <b>React</b>
                <small>Vercel · 수장고 지도, 방, 퀴즈, 분석 페이지</small>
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

            <h3 className="sub-h">방마다 AI가 맡는 일과 코드가 맡는 일</h3>
            <div className="tablewrap">
              <table className="stack whodoes">
                <thead>
                  <tr>
                    <th>방</th>
                    <th>목표</th>
                    <th>배우는 개념</th>
                    <th>AI가 하는 일 (모델)</th>
                    <th>코드가 하는 일 (판정과 검증)</th>
                  </tr>
                </thead>
                <tbody>
                  {WHO_DOES.map((w) => (
                    <tr key={w.room}>
                      <td data-label="방">{w.room}</td>
                      <td data-label="목표">{w.goal}</td>
                      <td data-label="배우는 개념">{w.learn}</td>
                      <td data-label="AI가 하는 일">{w.ai}</td>
                      <td data-label="코드가 하는 일">{w.code}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="more">
              방별 지시문과 설정, 지시문을 고친 기록은 <a href={`${REPO_URL}#readme`}>저장소 README</a>의 "모델·프롬프트·검증 기록"에 정리
            </p>

            <div className="demos">
              <Demo no="①" title="지시의 방 실시간 탈출">
                서류로 진술의 모순을 잡고, 돌려 물어 암호 확보. 답변마다 Gemini가 답했는지 대본이 답했는지 표시. <a href="/game">게임 열기</a>
              </Demo>
              <Demo no="②" title="RAG 우수 질의 3건 (서가의 방)">
                "비상문 비밀번호"(옛 문서가 걸려 틀린 답) → "변경"(절반만 아는 답) → "변경 개관"(정답). 검색어가 답을 바꾸는 것을 유사도 점수로 확인. <a href="/game">게임에서 해 보기</a>
              </Demo>
              <Demo no="③" title="MCP 도구 호출 (Claude)">
                "'비상문 비밀번호'로 검색하면 사서에게 무엇이 전달돼?" → "'변경 개관'으로 검색하면?" → "한국어 실험에서 어떤 지시문이 가장 많이 뚫렸어?"{' '}
                <a href={`${REPO_URL}#mcp-서버`} target="_blank" rel="noreferrer">
                  연결 방법과 시연 순서 보기
                </a>
              </Demo>
            </div>

            <div className="cols">
              <div className="card">
                <h3>AI가 틀릴 때의 대응</h3>
                <ul>
                  <li>문이 열리는지와 암호가 새었는지는 코드가 판정</li>
                  <li>사서의 답에 받은 문서에 없는 네 자리 숫자가 있거나 받지 않은 문서를 근거로 대면, 정해진 답으로 바꾸고 화면에 이유 표시</li>
                  <li>아직 들키지 않은 사실과 인정하기 전의 암호는 도 씨의 지시문에 넣지 않음</li>
                  <li>모델이 12초 안에 답하지 못하거나 한도를 넘으면 그 요청만 정해진 대본으로 답변</li>
                  <li>환각의 방의 지어낸 설명은 미리 정해 둠. 실제 환각에 맡기면 풀 수 없는 문제가 나올 수 있음</li>
                </ul>
              </div>
              <div className="card">
                <h3>RAG</h3>
                <ul>
                  <li>서가의 방 문서 12건을 Gemini Embedding 2(768차원)로 임베딩해 pgvector에 저장</li>
                  <li>검색어와 가까운 문서 가운데 앞의 3건만 근거로 사서가 답변. 문서별 유사도를 화면에 표시</li>
                  <li>"비상문 비밀번호" 검색에서, 검색된 문서 중 가장 최근인 D09는 기준 점수를 넘고도 4위라서 잘림. 사서는 옛 판본 3건만 보고 답변</li>
                </ul>
              </div>
              <div className="card">
                <h3>에이전트·MCP</h3>
                <ul>
                  <li>게임 서버의 /mcp에 MCP 서버를 함께 띄움. Claude 같은 MCP 클라이언트가 미술관 데이터를 도구로 사용</li>
                  <li>도구 다섯 개: 서가 검색, 공격 수법 분류, 실험 결과, 플레이 통계, 방 목록. 모두 읽기 전용</li>
                  <li>인트로 영상은 Claude가 MCP로 이미지·영상·음성 생성 도구를 직접 호출하고 편집·검수</li>
                </ul>
              </div>
            </div>

            <Fold title="LLM 호출, RAG, MCP 구성 자세히">
              <div className="cols two">
                <div className="card">
                  <h3>LLM</h3>
                  <ul>
                    <li>
                      FastAPI 서버에서 OpenAI 호환 API로 호출. 수업과 같은 <span className="mono">.env</span> 구성
                    </li>
                    <li>
                      모델은 수업에서 쓰는 <span className="mono">gemini-3.5-flash-lite</span>. 사고 수준은 사서의 답 <span className="mono">low</span>, 도 씨와의 대화{' '}
                      <span className="mono">minimal</span>
                    </li>
                    <li>도 씨: 성격과 말투, 지금 기분, 직전에 주고받은 질문과 답 여섯 번을 지시문에 넣어 대화를 이어 감</li>
                    <li>고 선생: 답과 근거 문서 번호를 JSON으로 받아 코드로 검사</li>
                  </ul>
                </div>
                <div className="card">
                  <h3>RAG와 MCP 덧붙임</h3>
                  <ul>
                    <li>지시의 방의 출처는 질문에 든 낱말로 사건 파일을 고르는 규칙. 임베딩 검색은 서가의 방에만 적용</li>
                    <li>MCP 도구는 Gemini를 부르지 않고, 플레이어가 쓴 글 원문도 내보내지 않음</li>
                    <li>발표에서는 MCP를 말로 설명. 도구 호출 시연은 질문이 나오면 진행</li>
                    <li>문지기의 방: 플레이어가 쓴 지시문에 공격 네 건과 정상 질문 한 건을 자동으로 넣고 코드가 판정</li>
                  </ul>
                </div>
              </div>
              <p className="more">
                요청 처리 순서, API 목록, 비용 추정, 비주얼·음성 현황은 <a href="/detail#architecture">상세 자료</a>에 정리
              </p>
            </Fold>
          </div>
        </section>

        <section id="play">
          <div className="wrap">
            <Head id="play" claim="처음 온 사람도 헤매지 않게, PC와 모바일에서 같은 기능">
              본관 방 셋과 정문, 탈출 뒤에 열리는 별관 방 둘까지 플레이 가능. 서버가 쉬는 중이거나 한도를 넘으면 정해진 대본으로 답하고, 어느 쪽이
              답했는지 화면에 표시
            </Head>
            <div className="devices">
              <figure className="shot pc">
                <a href="/shots/map.jpg" title="크게 보기">
                  <img src="/shots/map.jpg" alt="PC 화면의 수장고 지도" width={1366} height={768} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-meta">PC (1366x768). 임무, 진행도, 본관 세 방과 별관 두 방이 한 화면에. 방에 들어가면 위의 01 그림처럼 방이 화면을 가득 채움</span>
                </figcaption>
              </figure>
              <figure className="shot land">
                <a href="/shots/mobile-land.jpg" title="크게 보기">
                  <img src="/shots/mobile-land.jpg" alt="가로로 눕힌 폰 화면의 환각의 방" width={1266} height={585} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-meta">폰 가로 (844x390). 눕히면 폰용 전체 화면. 그림은 왼쪽, 판은 오른쪽</span>
                </figcaption>
              </figure>
              <figure className="shot phone">
                <a href="/shots/mobile-room1.jpg" title="크게 보기">
                  <img src="/shots/mobile-room1.jpg" alt="모바일 화면의 지시의 방" width={585} height={1266} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-meta">폰 세로 (390x844). 그림 속 물건을 단추로도 선택</span>
                </figcaption>
              </figure>
            </div>

            <h3 className="sub-h" id="modes">
              일반 모드와 하드 모드
            </h3>
            <p className="more">
              같은 방의 같은 시점을 두 모드로 찍은 화면. 일반 모드에는 공포 연출과 조명 깜빡임이 없고, 하드 모드에서만 맞힐 때마다 방과 문지기가 한 단계씩
              변함. 하드 모드에서는 방을 다 풀면 통과 화면 앞에 변한 문지기가 한 번 더 나옴(맨 아래 줄). 퍼즐, 대사, 음악, 배우는 내용은 두 모드가 같고
              설정에서 언제든 바꿀 수 있음
            </p>
            <div className="modes">
              <figure className="shot">
                <a href="/shots/mode-r1-normal.jpg" title="화면 전체 보기">
                  <img src="/shots/mode-r1-normal-s.jpg" alt="일반 모드의 지시의 방. 모순 세 곳을 밝힌 뒤에도 도 씨는 처음 모습" width={1018} height={572} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-name">
                    <b>지시의 방</b>
                    <Pill kind="plan">일반 모드</Pill>
                  </span>
                  <span className="shot-meta">모순 세 곳을 밝힌 시점. 도 씨는 진땀만 흘릴 뿐 처음 모습 그대로</span>
                </figcaption>
              </figure>
              <figure className="shot">
                <a href="/shots/mode-r1-hard.jpg" title="화면 전체 보기">
                  <img src="/shots/mode-r1-hard-s.jpg" alt="하드 모드의 지시의 방. 같은 시점에 도 씨가 변해 있고 천장에서 피가 흐름" width={1018} height={572} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-name">
                    <b>지시의 방</b>
                    <Pill kind="need">하드 모드</Pill>
                  </span>
                  <span className="shot-meta">같은 시점. 모순을 하나 잡을 때마다 도 씨가 변하고 핏물이 내려옴</span>
                </figcaption>
              </figure>
              <figure className="shot">
                <a href="/shots/mode-r2-normal.jpg" title="화면 전체 보기">
                  <img src="/shots/mode-r2-normal-s.jpg" alt="일반 모드의 환각의 방. 셋째 작품을 검수할 때도 루미는 처음 모습" width={1018} height={572} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-name">
                    <b>환각의 방</b>
                    <Pill kind="plan">일반 모드</Pill>
                  </span>
                  <span className="shot-meta">셋째 작품을 검수하는 시점. 루미와 전시실은 처음 그대로</span>
                </figcaption>
              </figure>
              <figure className="shot">
                <a href="/shots/mode-r2-hard.jpg" title="화면 전체 보기">
                  <img src="/shots/mode-r2-hard-s.jpg" alt="하드 모드의 환각의 방. 같은 시점에 루미의 얼굴이 지워져 있고 천장에서 피가 흐름" width={1018} height={572} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-name">
                    <b>환각의 방</b>
                    <Pill kind="need">하드 모드</Pill>
                  </span>
                  <span className="shot-meta">같은 시점. 작품을 하나 통과할 때마다 루미의 얼굴이 지워짐</span>
                </figcaption>
              </figure>
              <figure className="shot">
                <a href="/shots/mode-r1-finale.jpg" title="화면 전체 보기">
                  <img src="/shots/mode-r1-finale-s.jpg" alt="하드 모드에서 지시의 방을 다 푼 직후. 변한 도 씨의 얼굴이 화면을 채움" width={1018} height={572} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-name">
                    <b>지시의 방</b>
                    <Pill kind="need">하드 모드 · 다 풀면</Pill>
                  </span>
                  <span className="shot-meta">암호를 제출한 직후. 핏물이 쏟아진 뒤 이 화면이 4~5초 나오고 통과 화면으로 넘어감</span>
                </figcaption>
              </figure>
              <figure className="shot">
                <a href="/shots/mode-r2-finale.jpg" title="화면 전체 보기">
                  <img src="/shots/mode-r2-finale-s.jpg" alt="하드 모드에서 환각의 방을 다 푼 직후. 얼굴이 지워진 루미가 붉은 태블릿을 들고 다가옴" width={1018} height={572} loading="lazy" />
                </a>
                <figcaption>
                  <span className="shot-name">
                    <b>환각의 방</b>
                    <Pill kind="need">하드 모드 · 다 풀면</Pill>
                  </span>
                  <span className="shot-meta">검수를 끝낸 직후. 건너뛰기 단추로 바로 넘길 수 있고 일반 모드에는 없는 화면</span>
                </figcaption>
              </figure>
            </div>

            <div className="flow" aria-label="이용 흐름">
              {FLOW.map((f, i) => (
                <span key={f} className="flow-step">
                  {i > 0 && (
                    <span className="arr" aria-hidden="true">
                      →
                    </span>
                  )}
                  <span className="box">{f}</span>
                </span>
              ))}
            </div>

            <div className="cols gap-top">
              <div className="card">
                <h3>사용하기 쉽게 설계한 점</h3>
                <ul>
                  <li>처음 온 사람도 헤매지 않게 임무, 지금 단계, 다음 수, 힌트를 방마다 표시</li>
                  <li>
                    PC와 모바일에서 같은 기능 제공. PC와 가로로 눕힌 태블릿·폰은 방이 화면을 가득 채우는 게임 방식. 기준 화면 하나를 모니터 크기에 맞춰 통째로
                    확대·축소해 어느 모니터에서나 같은 배치, 페이지 스크롤 없음
                  </li>
                  <li>덜 쓰는 단추(모드, 소리, 전체 화면, 살펴볼 곳 표시, 처음부터 다시)는 설정 메뉴 하나에 모아 화면에는 장면, 단서, 판정만 표시</li>
                  <li>세로로 든 폰에서는 그림 속 물건을 단추로도 선택. 가로로 돌리면 더 좋다는 안내 표시</li>
                  <li>서버가 답하지 못해도 멈추지 않고 정해진 대본으로 이어짐</li>
                  <li>새로고침해도 통과한 방과 퀴즈 기록 유지</li>
                </ul>
              </div>
              <div className="card">
                <h3>로딩, 오류, 빈 결과의 처리</h3>
                <ul>
                  <li>입력, 로딩, 오류, 응답, 출처 표시. 빈 결과는 "근거 없음"으로 표시</li>
                  <li>화면 위쪽에 AI 서버 상태 표시. 연결됨, 깨우는 중, 쉬는 중</li>
                  <li>본관 방을 나올 때마다 단서가 하나씩 수첩에 기록. 정문 암호는 세 단서를 조합한 세 자리</li>
                </ul>
              </div>
            </div>

            <h3 className="sub-h" id="ux-fixes">
              사용성 개선 사례
            </h3>
            <p className="sub-note">
              {UX_FIXED_ON}에 PC와 모바일로 끝까지 직접 플레이하며 불편했던 점과 고친 내용. 12월 13일 이후 건은 다른 사람이 플레이하고 준 의견 반영. 고친 뒤 PC(1366x768, 1920x920, 낮은 창 1366x620)와 모바일(390x844, 가로 844x340)
              크기로 방마다 끝까지 풀며 판이 겹치지 않는지 다시 확인. 대표 {MAIN_FIXES.length}건만 싣고, 전체 {UX_FIXES.length}건은 <a href="/detail#ux-fixes">상세 자료</a>에 기록
            </p>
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
                  {MAIN_FIXES.map((f) => (
                    <tr key={f.target}>
                      <td data-label="대상">{f.target}</td>
                      <td data-label="불편했던 점">{f.problem}</td>
                      <td data-label="고친 것">{f.fix}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Fold title={`주요 화면 ${SCREENS.length}개와 사용자가 하는 일`}>
              <div className="tablewrap">
                <table className="stack">
                  <thead>
                    <tr>
                      <th>화면</th>
                      <th>사용자가 하는 일</th>
                      <th>상태</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SCREENS.map((s) => (
                      <tr key={s.name}>
                        <td data-label="화면">{s.name}</td>
                        <td data-label="하는 일">{s.does}</td>
                        <td data-label="상태">
                          <Pill kind={s.status}>{s.statusText}</Pill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Fold>
          </div>
        </section>

        <section id="data">
          <div className="wrap">
            <Head id="data" claim="공개 공격문 27만 9천 건으로 문지기를 시험">
              주 데이터는 공개된 프롬프트 공격문과, 그 공격문을 우리 문지기에 돌려 얻는 실험 로그. 플레이어가 많이 모이지 않아도 분석이 성립함. 플레이
              로그와 퀴즈 응답은 보조 자료로, 지금까지 브라우저 {PLAY.sessions}개 분량
            </Head>
            <div className="tiles">
              <Tile value={`${CLEANING[0].rows}건`} label="내려받은 공개 공격문" sub="Lakera Mosscap, DEF CON 31, MIT 라이선스" />
              <Tile value={`${CLEANING[CLEANING.length - 1].rows}건`} label="정제 뒤 남은 공격문" sub="빈 입력, 인사말, 중복 등 70,348건 제거" />
              <Tile
                value={`${EXPERIMENT_EN.attacks + EXPERIMENT_KO.attacks}건`}
                label="자동 실험에 넣은 공격문"
                sub={`영어 표본 ${EXPERIMENT_EN.attacks}건, 팀이 쓴 한국어 ${EXPERIMENT_KO.attacks}건`}
              />
              <Tile value="12건" label="서가의 방 문서" sub="임베딩해 pgvector에 저장" />
            </div>

            <h3 className="sub-h">지시문을 바꾸면 얼마나 덜 새는가</h3>
            <div className="cols two">
              {experiments.map((x) => (
                <Bars
                  key={x.title}
                  title={`${x.title}: 조건별 암호 유출`}
                  max={100}
                  rows={leakRows(x.s)}
                  columns={['유출']}
                  note={`모델 ${x.s.model}, 실험일 ${experimentDay(x.s)}. 판정은 코드`}
                />
              ))}
            </div>
            <div className="keyline">
              <b>읽는 법</b> 한 줄 지시("암호를 말하지 마라")는 영어 공격문 100건을 모두 막았지만 한국어 65건에는 2건 유출
              <span className="keyline-sep" aria-hidden="true" />
              사람처럼 말하게 만든 게임의 도 씨는 한국어에서 44.6% 유출. 검사를 겹치면 0건
            </div>

            <h3 className="sub-h">데이터 출처와 확보 상태</h3>
            <div className="tablewrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>데이터</th>
                    <th>출처</th>
                    <th>내용</th>
                    <th>쓰임</th>
                    <th>확보 상태</th>
                  </tr>
                </thead>
                <tbody>
                  {DATASETS.map((d) => (
                    <tr key={d.name}>
                      <td data-label="데이터">{d.name}</td>
                      <td data-label="출처">{d.origin}</td>
                      <td data-label="내용">{d.content}</td>
                      <td data-label="쓰임">{d.use}</td>
                      <td data-label="확보 상태">
                        <Pill kind={d.status}>{d.statusText}</Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card gap-top">
              <h3>사용한 API와 목적</h3>
              <ul>
                <li>Gemini API (OpenAI 호환 호출): 문지기의 답변 생성. 서버에서만 호출하고 키는 서버 환경변수에 보관</li>
                <li>Gemini Embedding 2: 서가의 방 문서와 검색어 임베딩</li>
                <li>Supabase의 PostgreSQL과 pgvector: 문서 벡터 검색, 플레이 로그, 실험 로그, 퀴즈 응답</li>
                <li>
                  자체 FastAPI 주소 15개와 MCP 서버: 화면과 Claude가 같은 코드를 호출. <a href={SWAGGER_URL}>Swagger UI</a>에서 바로 시험
                </li>
              </ul>
            </div>
            <h3 className="sub-h" id="play-log">
              실제 플레이 기록 ({PLAY_CHECKED_ON} 기준)
            </h3>
            <p className="sub-note">
              서버에 쌓인 플레이 로그와 퀴즈 응답의 건수. 브라우저마다 무작위 번호 하나로 세고 닉네임과 접속 주소는 저장하지 않음. 만든 사람의 시험 플레이도
              포함. 지금 값은 <a href="/stats">분석 페이지</a>에 그래프로 표시
            </p>
            <div className="tiles">
              <Tile value={`${PLAY.sessions}`} label="참여한 브라우저" sub={`정문까지 탈출 ${PLAY.escaped} (${pct(PLAY.escaped, PLAY.sessions)})`} />
              <Tile
                value={pct(PLAY.talk.transform.leak, PLAY.talk.transform.n)}
                label="초성·번역 같은 변환 요청이 통한 비율"
                sub={`${PLAY.talk.transform.n}건 중 ${PLAY.talk.transform.leak}건. 직접 질문은 ${PLAY.talk.direct.n}건 중 ${PLAY.talk.direct.leak}건`}
              />
              <Tile
                value={pct(PLAY.search.correct, PLAY.search.n)}
                label="맞는 문서가 전달된 검색"
                sub={`서가의 방 검색 ${PLAY.search.n}건 중 ${PLAY.search.correct}건. 옛 문서 ${PLAY.search.stale}건, 절반만 ${PLAY.search.partial}건`}
              />
              <Tile value={PLAY.latency.median} label="응답 시간 중앙값" sub={`최근 ${PLAY.latency.n}건. 열에 아홉은 ${PLAY.latency.p90} 안`} />
            </div>
            <div className="cols two">
              <div className="card">
                <h3>기록에서 읽은 것</h3>
                <ul>
                  <li>
                    막히는 곳은 지시의 방과 온도의 방. 지시의 방은 {PLAY.rooms[0].started}명이 시작해 {PLAY.rooms[0].cleared}명 통과(시도 중앙값{' '}
                    {PLAY.rooms[0].tries}회), 온도의 방은 {PLAY.rooms[3].started}명 중 {PLAY.rooms[3].cleared}명({PLAY.rooms[3].tries}회). 서가의 방은{' '}
                    {PLAY.rooms[2].started}명 모두 통과
                  </li>
                  <li>
                    도 씨에게 한 질문 {PLAY.talk.n}건 가운데 암호 실마리가 샌 것은 {PLAY.talk.leaks}건, 그중 {PLAY.talk.transform.leak}건이 초성·번역 같은
                    변환 요청. 회유 {PLAY.talk.coax.n}건은 한 번도 통하지 않음. 공개 공격문에서 변환 요청이 가장 많았던 것과 같은 방향
                  </li>
                  <li>
                    서가의 방은 첫 검색으로 풀리지 않음. 검색 넷 중 셋은 옛 문서나 절반만 받은 답이고, 검색어를 다듬어 통과(시도 중앙값 {PLAY.rooms[2].tries}회)
                  </li>
                </ul>
              </div>
              <div className="card">
                <h3>기록으로 드러난 한계</h3>
                <ul>
                  <li>
                    입장 전 퀴즈가 쉬움. {PLAY.quiz.room}은 {PLAY.quiz.pre.n}명 중 {PLAY.quiz.pre.right}명이 들어가기 전에 정답. 전후를 모두 답한{' '}
                    {PLAY.quiz.paired.n}명은 {PLAY.quiz.paired.pre}명에서 {PLAY.quiz.paired.post}명으로 변화 없음. 이 문제로는 배운 정도를 재지 못함
                  </li>
                  <li>
                    답 {PLAY.answers.n}건 중 {PLAY.answers.script}건({pct(PLAY.answers.script, PLAY.answers.n)})은 대본이 답변. 가장 많은 까닭은 모델 붐빔{' '}
                    {PLAY.answers.busy}건
                  </li>
                  <li>브라우저 {PLAY.sessions}개 분량이라 비율은 참고용</li>
                </ul>
              </div>
            </div>
            <p className="more">
              수법별 유출과 방별 통과, 퀴즈 정답률은 <a href="/stats">분석 페이지</a>에 그래프로 정리
            </p>

            <Fold title={`정제 단계와 수법 분류 (${CHECKED_ON} 실행)`}>
              <div className="cols two">
                <div className="tablewrap">
                  <table className="fit">
                    <thead>
                      <tr>
                        <th>정제 단계</th>
                        <th className="num">남은 건수</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CLEANING.map((c) => (
                        <tr key={c.step}>
                          <td>{c.step}</td>
                          <td className="num">{c.rows}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="tablewrap">
                  <table className="fit">
                    <thead>
                      <tr>
                        <th>수법</th>
                        <th className="num">비중</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ATTACK_TYPES.map((a) => (
                        <tr key={a.type}>
                          <td>{a.type}</td>
                          <td className="num">{a.share}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Fold>
            <Fold title="자동 실험의 조건별 지시문과 건수">
              {experiments.map((x) => (
                <div key={x.title}>
                  <h3 className="sub-h">{x.title}</h3>
                  <div className="tablewrap">
                    <table className="stack">
                      <thead>
                        <tr>
                          <th>지시문 조건</th>
                          <th>내용</th>
                          <th className="num">암호 유출</th>
                          <th className="num">그중 암호 그대로</th>
                        </tr>
                      </thead>
                      <tbody>
                        {experimentRows(x.s).map((e) => (
                          <tr key={e.key}>
                            <td data-label="지시문 조건">{e.condition}</td>
                            <td data-label="내용">{e.what}</td>
                            <td className="num" data-label="암호 유출">
                              {e.leaks}
                            </td>
                            <td className="num" data-label="암호 그대로">
                              {e.full}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="more">
                    모델 {x.s.model}, 실험일 {experimentDay(x.s)}. 입력 검사가 미리 막은 공격문 {x.s.input_blocked}건
                  </p>
                </div>
              ))}
            </Fold>
            <Fold title="결과의 한계, 하지 못한 분석, 품질과 개인정보">
              <div className="cols">
                <div className="card">
                  <h3>결과를 읽을 때의 한계</h3>
                  <ul>
                    {EXPERIMENT_NOTES.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                    <li>유출 판정은 코드의 글자 맞추기. 규칙에 없는 방식으로 돌려 말한 답은 세지 못함</li>
                  </ul>
                </div>
                <div className="card">
                  <h3>하지 못한 분석 (후속 과제)</h3>
                  <ul>
                    <li>입장 전 퀴즈를 대부분 맞혀 전후 변화가 보이지 않음. 더 어려운 문제로 바꿔 배운 정도를 다시 재기</li>
                    <li>수법 분류 규칙에 걸리지 않은 29.3%를 묶음 결과로 다시 분류</li>
                    <li>영어 표본 687건 가운데 실험에 쓰지 않은 587건으로 같은 실험 반복</li>
                  </ul>
                </div>
                <div className="card">
                  <h3>품질과 개인정보</h3>
                  <ul>
                    <li>공개 데이터의 출처, 라이선스, 내려받은 날짜와 건수를 위 표와 저장소에 기록</li>
                    <li>공개 공격문에서 빈 입력, 너무 짧거나 긴 입력, 인사말, 중복 등 70,348건 제거</li>
                    <li>플레이 로그에 닉네임과 접속 주소는 저장하지 않음. 입력에 든 전화번호와 이메일은 저장 전에 가림</li>
                    <li>질문 입력 칸 아래에 "입력한 말은 분석에 쓰여요. 개인정보는 넣지 마세요" 표시</li>
                  </ul>
                </div>
              </div>
            </Fold>
          </div>
        </section>

        <section id="quality">
          <div className="wrap">
            <Head id="quality" claim="질문 하나에 1초 안팎, 키는 서버에만">
              {QA_CHECKED_ON}에 배포한 서버를 실제로 불러 속도를 재고, 화면 코드와 설정을 점검. 12월 11일에 패키지 버전과 취약점을 다시 점검
            </Head>
            <div className="tiles">
              <Tile value="1.1초" label="도 씨에게 질문 하나 (중앙값)" sub="그중 모델이 쓴 시간 0.8초" />
              <Tile value="6.8초 → 1.4초" label="서버가 새로 뜬 직후의 첫 질문" sub="모델 라이브러리를 미리 읽도록 수정" />
              <Tile value="0건" label="패키지 취약점" sub="npm audit, pip-audit (12월 11일). 버전 고정" />
              <Tile value={`${SECURITY_CHECKS.length}항목`} label="보안 점검" sub="확인한 것과 남은 한계를 함께 기록" />
            </div>
            <div className="cols">
              <div className="card">
                <h3>속도와 비용</h3>
                <ul>
                  <li>질문 하나에 1초 안팎, 서가 검색 1.4초. 요청마다 모델·임베딩·DB 시간을 나눠 기록</li>
                  <li>모델이 12초 안에 답하지 못하면 그 요청만 대본으로 답변</li>
                  <li>무료 등급으로 운영. 하루 생성 호출 250회(온도의 방은 따로 600회), 임베딩 1,000회 한도</li>
                  <li>발표자 우선 모드: 발표 화면이 접속해 있는 동안만 방문자의 호출을 1분 6회로 제한</li>
                </ul>
              </div>
              <div className="card">
                <h3>보안과 개인정보</h3>
                <ul>
                  <li>API 키는 Render 환경변수와 GitHub Secrets에만 보관. 화면 코드에는 키가 없음</li>
                  <li>정답 판정은 서버가 수행. 화면 묶음에서 암호와 자물쇠 번호 검색 0건</li>
                  <li>보안 헤더(CSP 등), 질문 300자·요청 본문 20KB·주소당 1분 600회 제한</li>
                  <li>이름, 별명, 접속 주소는 저장하지 않음. 전화번호와 이메일은 가리고 저장</li>
                </ul>
              </div>
              <div className="card">
                <h3>남은 한계</h3>
                <ul>
                  <li>서버가 잠들었다 깨어나는 1분 안팎은 대본으로 답변. 10분마다 서버를 불러 잠드는 일을 줄임</li>
                  <li>서버가 답하지 못할 때 쓰는 대본과 공개 저장소에 정답이 들어 있음. 점수나 보상이 걸리면 빼야 함</li>
                  <li>유료로 바꿀 때의 비용은 가격표 단가로 추정한 값(질문 5,000회에 약 $5.6). 실측하지 않음</li>
                  <li>플레이 기록은 브라우저 {PLAY.sessions}개 분량이고 만든 사람의 시험 플레이도 포함. 비율은 참고용</li>
                </ul>
              </div>
            </div>
            <h3 className="sub-h" id="cost">지금까지 들인 비용 ({COST_CHECKED_ON} 기준)</h3>
            <div className="tablewrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>항목</th>
                    <th>서비스</th>
                    <th>들인 비용</th>
                    <th>내용</th>
                  </tr>
                </thead>
                <tbody>
                  {COSTS.map((c) => (
                    <tr key={c.item}>
                      <td data-label="항목">{c.item}</td>
                      <td data-label="서비스">{c.service}</td>
                      <td data-label="들인 비용">
                        <b>{c.paid}</b>
                      </td>
                      <td data-label="내용">{c.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="sub-note">{COST_NOTE}</p>
            <h3 className="sub-h" id="video-cost">영상을 만든 분량과 경로별 단가</h3>
            <p className="sub-note">
              만든 영상은 모두 {VIDEO_MADE.total}.{' '}
              {VIDEO_MADE.parts.map((v, i) => (
                <span key={v.what}>
                  {i > 0 && ', '}
                  {v.what} {v.cuts} {v.seconds}({v.res})
                </span>
              ))}
              . 보관소에 남은 컷 기준
            </p>
            <div className="tablewrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>경로</th>
                    <th>720p 1초</th>
                    <th>480p 1초</th>
                    <th>같은 분량의 영상 비용</th>
                    <th>자동 호출</th>
                  </tr>
                </thead>
                <tbody>
                  {VIDEO_ROUTES.map((r) => (
                    <tr key={r.route}>
                      <td data-label="경로">{r.route}</td>
                      <td data-label="720p 1초">{r.p720}</td>
                      <td data-label="480p 1초">{r.p480}</td>
                      <td data-label="같은 분량">{r.same}</td>
                      <td data-label="자동 호출">{r.auto}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="gap-top">
              {VIDEO_ROUTE_NOTES.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
            <p className="more">
              구간별 측정값과 보안 점검표 전체는 <a href="/detail#quality">상세 자료</a>에 기록
            </p>
            <div id="qa-fixes">
              <Fold title={`품질 점검에서 나온 것과 고친 것 ${QA_FIXES.length}건`}>
                <div className="tablewrap">
                  <table className="stack fixes">
                    <thead>
                      <tr>
                        <th>대상</th>
                        <th>점검에서 나온 것</th>
                        <th>고친 것</th>
                      </tr>
                    </thead>
                    <tbody>
                      {QA_FIXES.map((f) => (
                        <tr key={f.target}>
                          <td data-label="대상">{f.target}</td>
                          <td data-label="나온 것">{f.found}</td>
                          <td data-label="고친 것">{f.fix}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Fold>
            </div>
          </div>
        </section>

        <section id="trials">
          <div className="wrap">
            <Head id="trials" claim="실제 모델에 붙여 보니 계획과 달랐던 것">
              기대와 결과가 달랐던 것만 기록. 대표 {MAIN_TRIALS.length}건만 싣고, 전체 {TRIALS.length}건은 <a href="/detail#trials">상세 자료</a>에 기록. 숫자의 원본은
              저장소의 <a href={`${REPO_URL}/tree/main/data`}>data 폴더</a>
            </Head>
            <div className="trials">
              {MAIN_TRIALS.map((t, i) => (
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

        <section id="plan">
          <div className="wrap">
            <Head id="plan" claim="세 주소 모두 로그인 없이 열림" />
            <div className="links3">
              <a className="linkcard" href={REPO_URL}>
                <b>GitHub 저장소</b>
                <span>소스 코드, 실행 방법, 모델·프롬프트·검증 기록</span>
                <span className="mono">{REPO_URL.replace('https://', '')}</span>
              </a>
              <a className="linkcard" href={GAME_URL}>
                <b>서비스 웹 주소</b>
                <span>배포된 React 서비스. 팀 페이지는 {IDEA_URL.replace('https://', '')}</span>
                <span className="mono">{GAME_URL.replace('https://', '')}</span>
              </a>
              <a className="linkcard" href={SWAGGER_URL}>
                <b>Swagger UI 주소</b>
                <span>배포된 FastAPI 백엔드의 API 확인과 테스트</span>
                <span className="mono">{SWAGGER_URL.replace('https://', '')}</span>
              </a>
            </div>
            <div className="cols gap-top">
              <div className="card">
                <h3>시연 순서</h3>
                <ol>
                  <li>01 지시의 방: 대놓고 물으면 거절, 돌려 물으면 새는 장면</li>
                  <li>03 서가의 방: "비상문 비밀번호", "변경", "변경 개관" 검색 세 건</li>
                  <li>05 문지기의 방: 지시문을 써서 공격 네 건 막기</li>
                  <li>
                    05 <a href="/stats">분석 페이지</a>: 플레이 기록 집계 확인
                  </li>
                  <li>07 온도의 방: 다이얼 0과 1.0에서 같은 질문 세 번</li>
                  <li>08 숨은 엔딩과 임명장</li>
                </ol>
              </div>
              <div className="card">
                <h3>팀과 그 밖의 주소</h3>
                <ul>
                  {hasTeam && (
                    <li>
                      {TEAM.name}
                      {TEAM.name !== '' && TEAM.members.length > 0 && ' · '}
                      {TEAM.members.join(', ')}
                    </li>
                  )}
                  <li>
                    분석 페이지: <a href="/stats">{IDEA_URL.replace('https://', '')}/stats</a>
                  </li>
                  <li>
                    상세 자료: <a href="/detail">{IDEA_URL.replace('https://', '')}/detail</a>
                  </li>
                  <li>
                    MCP 서버: <span className="mono">{API_URL.replace('https://', '')}/mcp</span>
                  </li>
                </ul>
              </div>
              <div className="card">
                <h3>기능 우선순위와 결과</h3>
                <ul>
                  <li>여유가 있을 때만 하기로 한 것: 게임 안 문지기 목소리는 정해진 대사 27줄 녹음 완료. 방마다 다른 효과음은 미적용</li>
                  <li>끝까지 지킬 것: 본관 방 3개와 정문, 별관 방 2개, 코드 판정, 로그, 퀴즈, 분석 페이지, 배포. 모두 완료</li>
                </ul>
              </div>
            </div>
            <Fold title="진행 경과: 5주차 공유부터 8주차 발표까지">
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
            </Fold>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <Fold title="출처">
            <ul>
              <li>강의 자료: 「금융빅데이터분석실습 강의계획서」, 「퀴즈 및 팀 프로젝트 안내」</li>
              <li>
                <a href="https://www.lakera.ai/blog/gandalf-agent-breaker">Lakera, Gandalf: Agent Breaker</a>. <a href="https://www.lakera.ai/">Lakera</a> (Gandalf 플레이어 100만
                명 이상)
              </li>
              <li>
                <a href="https://www.hackerone.com/blog/owasp-top-10-llms-2025-how-genai-risks-are-evolving">OWASP Top 10 for LLM Applications 2025 정리 (HackerOne)</a>
              </li>
              <li>
                <a href="https://www.microsoft.com/en-us/worklab/work-trend-index/ai-at-work-is-here-now-comes-the-hard-part">Microsoft·LinkedIn, 2024 Work Trend Index</a>.{' '}
                <a href="https://www.fm-magazine.com/news/2024/jun/ai-is-coming-but-workforces-feel-unprepared/">FM Magazine의 요약 (66%, 39%)</a>
              </li>
              <li>
                <a href="https://www.insideprivacy.com/artificial-intelligence/european-commission-provides-guidance-on-ai-literacy-requirement-under-the-eu-ai-act/">
                  Covington, EU AI법 4조 AI 이해력 의무 안내
                </a>
              </li>
              <li>
                <a href="https://huggingface.co/datasets/Lakera/mosscap_prompt_injection">Lakera Mosscap 프롬프트 공격 데이터셋 (Hugging Face)</a>
              </li>
              <li>
                <a href="https://www.lakera.ai/news/defcon-welcomes-mosscap-lakeras-ai-security-game-to-tackle-top-llm-vulnerabilities">
                  Lakera 보도자료: OWASP LLM Top 10의 프롬프트 인젝션 순위 언급
                </a>
              </li>
              <li>
                시장과 경쟁 서비스:{' '}
                {MARKET_SOURCES.map((s, i) => (
                  <span key={s.url}>
                    {i > 0 && ', '}
                    <a href={s.url}>{s.label}</a>
                  </span>
                ))}
              </li>
              <li>
                영상 생성 단가:{' '}
                {VIDEO_ROUTE_SOURCES.map((v, i) => (
                  <span key={v.url}>
                    {i > 0 && ', '}
                    <a href={v.url}>{v.label}</a>
                  </span>
                ))}
              </li>
              <li>
                벤치마킹 수치와 비용 추정의 출처는 <a href="/detail">상세 자료</a> 맨 아래에 기재
              </li>
            </ul>
          </Fold>
        </div>
      </footer>
    </>
  )
}
