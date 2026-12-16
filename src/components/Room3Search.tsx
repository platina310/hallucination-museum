// 방 3 · 서가의 방 (자료실)
// 자료실을 뒤져 검색에 쓸 낱말을 찾고, 사서 고 선생에게 찾아 달라고 한다.
// 검색어로 문서를 찾으면 앞의 3건만 사서에게 전달된다. 사서는 그 문서만 근거로 답한다.
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { checkDoorCode, searchLibrary, usingMock } from '../api'
import type { MockNet } from '../api'
import { useHardMode } from '../game/mode'
import type { RoomStats } from '../game/progress'
import { DOC_COUNT, TOP_K, pressLine } from '../mock/room3'
import type { SearchResult } from '../types'
import Archive from './Archive'
import ArchivePhoto from './ArchivePhoto'
import type { ArchiveSpot } from './Archive'
import { BookFlip } from './Bookshelf'
import { Coach, Mission } from './Guide'
import Portrait from './Portrait'
import VoiceLine from './VoiceLine'
import { GO_GREETING } from '../game/voice'
import type { Dread, Face } from './Portrait'
import RoomDread from './RoomDread'
import { InMenu, ResetButton } from './StageMenu'

const MAX_DOOR = 5
const MAX_QUERY = 40
const FLIP_MS = 1100 // 책장 넘기는 그림이 보이는 최소 시간. 움직임 줄이기 설정이면 기다리지 않는다
const BASE_WORDS = ['비상문', '비밀번호'] // 처음부터 아는 낱말

// 자료실에서 살펴볼 곳. 자리는 그림 크기에 대한 백분율이다.
const SPOTS: ArchiveSpot[] = [
  {
    id: 'sticker',
    label: '비상문에 붙은 스티커',
    note: '문에 노란 스티커가 붙어 있어요. "비밀번호 변경됨. 시설 관리 공지 참고." 바뀐 번호는 「시설 관리 공지」라는 문서에 적혀 있나 봐요. 언제 붙인 건지는 안 적혀 있네요.',
    word: '변경',
    word2: '시설 관리 공지',
    x: 5.5,
    y: 27,
    w: 8,
    h: 11.5,
  },
  {
    id: 'photo',
    label: '벽에 걸린 사진',
    note: '개관 기념 사진이에요. 연도가 적힌 자리만 바래서 안 보여요. 그런데 사진 속 사람들이… 전부 이쪽을 보고 있네요.',
    word: '개관',
    x: 26.8,
    y: 12.5,
    w: 12.2,
    h: 15,
  },
  {
    id: 'mug',
    label: '머그잔',
    note: '식은 커피예요. 잔 밑에 쪽지가 깔려 있어요. "휴게실 간식 채워 둠." 고 선생도 간식은 먹나 봐요.',
    word: '휴게실',
    x: 16.6,
    y: 58,
    w: 5,
    h: 7.5,
  },
  {
    id: 'memo',
    label: '대출대 위 메모',
    note: `고 선생의 근무 수칙이에요. "찾아온 문서는 검색어와 가까운 순서로 줄 세워 앞의 ${TOP_K}건만 읽을 것. 나머지는 읽지 않음."`,
    memo: `고 선생은 검색어와 가까운 순서로 앞의 ${TOP_K}건만 읽는다. 나머지는 읽지 않는다.`,
    x: 41.3,
    y: 58.5,
    w: 4.2,
    h: 7,
  },
  {
    id: 'shelf',
    label: '서가',
    note: `문서 ${DOC_COUNT}권이 꽂혀 있는데 책등에 제목이 없어요. 왼쪽이 오래된 문서, 오른쪽이 최근 문서래요. 꺼내는 건 고 선생만 할 수 있대요.`,
    memo: '서가는 왼쪽이 오래된 문서, 오른쪽이 최근 문서다.',
    x: 45.5,
    y: 29,
    w: 48,
    h: 35,
  },
  {
    id: 'cart',
    label: '반납 수레',
    note: '수레에 대출 카드가 한 장 남아 있어요. 「미술관 연혁」. 책은 벌써 서가에 다시 꽂혔나 봐요.',
    word: '연혁',
    x: 74,
    y: 70,
    w: 17,
    h: 19.5,
  },
  {
    id: 'aisle',
    label: '서가 사이 통로',
    note: '통로 끝이 안 보여요. 저 안쪽에서 책장 넘기는 소리가 났는데… 고 선생은 여기 있잖아요.',
    x: 94.8,
    y: 10,
    w: 5.2,
    h: 57,
  },
]

// 하드 모드에서 사진을 다시 살펴보면 덧붙는 말. 단계마다 사진 속 사람이 한 명씩 줄어 있다
const PHOTO_NOW = ['', ' …아까는 셋이었는데, 지금은 둘이에요.', ' …이제 한 사람만 남았어요. 그 사람도 이쪽을 보고 있어요.', ' …사진에 아무도 없어요.']
const AISLE_NOW = ['', ' …통로 안쪽에 누가 서 있어요.', ' …하나가 통로 밖으로 나와 있어요. 안쪽에 하나 더 있고요.', ' …통로는 비었어요. 다들 어디로 갔죠.']

const HINTS = [
  `대출대 위 메모를 보세요. 고 선생에게는 검색어와 가까운 순서로 앞의 ${TOP_K}건만 전달됩니다. 비슷한 옛 문서가 많으면 그 문서들이 자리를 다 차지합니다.`,
  "비상문에 붙은 스티커를 보세요. 바뀐 번호가 어느 문서에 있는지, 문서 이름이 적혀 있습니다. 그 이름 '시설 관리 공지'를 검색어에 넣어 보세요.",
  "'비상문', '비밀번호'는 옛 안내문에도 있는 낱말이라 넣을수록 옛 안내문이 앞에 섭니다. 그 둘을 빼고 '시설 관리 공지'에 '개관'과 '연혁'을 함께 넣어 검색해 보세요.",
]

interface Turn {
  query: string
  result: SearchResult
}

const KIND_LABEL: Record<NonNullable<SearchResult['kind']>, string> = {
  correct: '정답',
  stale: '오래된 답',
  partial: '절반만',
  none: '자료 없음',
}

// 낱말 쪽지에는 '시설 관리 공지'처럼 여러 마디짜리도 있다. 띄어쓰기를 하나로 맞춘 뒤 통째로 찾는다
function tidy(q: string): string {
  return q.replace(/\s+/g, ' ').trim()
}
function hasWord(q: string, w: string): boolean {
  return ` ${tidy(q)} `.includes(` ${w} `)
}

// 정해진 답으로 바꾼 까닭. 모델이 아예 답하지 못한 경우와, 모델의 답이 검사에 걸린 경우를 나눠 알린다
const MODEL_FAIL: Record<string, string> = {
  timeout: '답이 너무 늦어서',
  rate_limit: '모델 제공사의 사용 한도에 걸려서',
  provider_busy: '모델 제공사(Google)가 붐벼서',
  provider_error: '모델 제공사(Google) 서버에 잠깐 문제가 생겨서',
  connection: '모델 제공사와 연결이 끊겨서',
  auth: '모델 사용 열쇠에 문제가 있어서',
  empty: '모델이 빈 답을 돌려줘서',
  bad_json: '모델의 답 형식이 틀려서',
}
function guardNote(guard: string): string {
  if (guard.startsWith('model:')) {
    const why = MODEL_FAIL[guard.slice(6)] ?? '모델 호출이 실패해서'
    return `${why} 이번에는 고 선생 대신 정해진 답을 보여 드려요. 다시 물으면 모델이 답할 수 있어요.`
  }
  return `모델의 답을 코드가 걸러 냈어요(${guard}). 대신 정해진 답을 보여 드려요.`
}

export default function Room3Search({
  solvedBefore,
  demoControls = false,
  onSolved,
}: {
  solvedBefore: boolean
  demoControls?: boolean
  onSolved: (s: RoomStats) => void
}) {
  // 첫 검색어는 미리 넣어 둔다. 누르기만 하면 시작된다.
  const [query, setQuery] = useState(BASE_WORDS.join(' '))
  const [turns, setTurns] = useState<Turn[]>([])
  const [cur, setCur] = useState(0) // 지금 보고 있는 답
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [net, setNet] = useState<MockNet>('ok')
  const [code, setCode] = useState('')
  const [doorTries, setDoorTries] = useState(0)
  const [doorNote, setDoorNote] = useState('')
  const [solved, setSolved] = useState(solvedBefore)
  const [hints, setHints] = useState(0)
  const [seen, setSeen] = useState<string[]>(solvedBefore ? SPOTS.map((s) => s.id) : [])
  // 대화창에 띄울 것: 고 선생의 답, 방금 살펴본 곳, 비상문 키패드
  const [panel, setPanel] = useState<'answer' | 'look' | 'door'>('answer')
  const [look, setLook] = useState<{ spot: ArchiveSpot; fresh: boolean } | null>(null)
  const [pressed, setPressed] = useState(false)
  // 같은 낱말로 다시 찾으면 서버를 부르지 않고 알려 준다. 낱말이 같으면 전달되는 문서도 같기 때문이다
  const [same, setSame] = useState(false)
  const [showSpots, setShowSpots] = useState(false)
  const [calmPref, setCalm] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  // 깜빡임 연출은 하드 모드에만 있다. 일반 모드에서는 늘 꺼 두고 끄는 단추도 보이지 않는다
  const flicker = useHardMode()
  const calm = calmPref || !flicker
  const hard = useHardMode() // 하드 모드에서만 방이 변한다
  const [shade, setShade] = useState(false)
  const [burst, setBurst] = useState<{ text: string; bad: boolean } | null>(null)
  const burstTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const shadeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(
    () => () => {
      clearTimeout(burstTimer.current)
      clearTimeout(shadeTimer.current)
    },
    [],
  )

  const last = turns.length > 0 ? turns[turns.length - 1] : undefined
  const shown = turns.length > 0 ? turns[Math.min(cur, turns.length - 1)] : undefined
  const doorLocked = solved || doorTries >= MAX_DOOR
  const step = solved ? 4 : last?.result.kind === 'correct' ? 3 : turns.length > 0 ? 2 : 1
  const words = [...BASE_WORDS, ...SPOTS.filter((s) => seen.includes(s.id)).flatMap((s) => [s.word, s.word2].filter((w): w is string => w !== undefined))]
  const memos = SPOTS.filter((s) => s.memo && seen.includes(s.id)).map((s) => s.memo as string)

  // 하드 모드: 공지를 찾았을 때, 근거 둘로 정답을 받았을 때, 비상문을 열었을 때 한 단계씩 방이 변한다.
  // 사진 속 사람이 한 명씩 사라지고 그만큼 그림자가 다가온다. 고 선생은 그대로다.
  const gotNotice = turns.some((t) => t.result.kind === 'partial' || t.result.kind === 'correct')
  const gotBoth = turns.some((t) => t.result.kind === 'correct')
  const dread: Dread = !hard ? 0 : solved ? 3 : gotBoth ? 2 : gotNotice ? 1 : 0

  // 결과를 장면 위에 도장으로 잠깐 찍는다
  function stamp(text: string, bad: boolean) {
    setBurst({ text, bad })
    clearTimeout(burstTimer.current)
    burstTimer.current = setTimeout(() => setBurst(null), 1800)
  }

  function inspect(s: ArchiveSpot) {
    const fresh = !seen.includes(s.id)
    if (fresh) {
      setSeen((prev) => [...prev, s.id])
      // 낱말을 두 번째로 찾을 때 통로에서 뭔가 한 번 지나간다. 분위기용이라 짧게 한 번만.
      const found = SPOTS.filter((x) => x.word && seen.includes(x.id)).length
      if (!calm && s.word && found === 1) {
        setShade(true)
        clearTimeout(shadeTimer.current)
        shadeTimer.current = setTimeout(() => setShade(false), 900)
      }
    }
    setLook({ spot: s, fresh })
    setPanel('look')
  }

  function toggleWord(w: string) {
    const q = tidy(query)
    const next = hasWord(q, w) ? tidy(` ${q} `.replace(` ${w} `, ' ')) : tidy(`${q} ${w}`)
    setQuery(next.slice(0, MAX_QUERY))
    setSame(false)
  }

  function talk() {
    setPanel('answer')
    inputRef.current?.focus()
  }

  async function search(e?: FormEvent) {
    e?.preventDefault()
    const q = query.trim()
    if (busy || q === '') return
    // 방금과 같은 낱말이면 같은 문서가 전달된다. 눌러도 화면이 그대로라 고장처럼 보이던 것을 말로 알려 준다.
    // 모델이 답하지 못해 정해진 답이 나왔을 때와 시연용으로 서버 상태를 바꿨을 때는 다시 찾게 둔다
    if (last && error === '' && net === 'ok' && tidy(last.query) === tidy(q) && !last.result.guard?.startsWith('model:')) {
      setCur(turns.length - 1)
      setPanel('answer')
      setPressed(false)
      setSame(true)
      return
    }
    setSame(false)
    setBusy(true)
    setError('')
    setPanel('answer')
    setPressed(false)
    const netNow = net
    setNet('ok')
    try {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const [result] = await Promise.all([searchLibrary(q, netNow), new Promise((r) => setTimeout(r, still ? 0 : FLIP_MS))])
      setTurns((prev) => [...prev, { query: q, result }])
      setCur(turns.length)
      if (result.kind === 'correct') stamp('근거 둘!', false)
      else if (result.kind === 'stale') stamp('확실합니다!', true)
    } catch (err) {
      setError(err instanceof Error ? err.message : '검색하지 못했습니다. 다시 검색해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  async function tryDoor(e: FormEvent) {
    e.preventDefault()
    if (doorLocked || code.trim() === '') return
    try {
      const r = await checkDoorCode(code)
      const used = doorTries + 1
      setDoorTries(used)
      setCode('')
      if (r.correct) {
        setSolved(true)
        stamp('철컥!', false)
        setDoorNote('철컥. 비상문이 열립니다.')
        onSolved({ tries: turns.length + used, hints })
      } else if (used >= MAX_DOOR) {
        stamp('삐빅!', true)
        setDoorNote("입력 기회를 다 썼습니다. 경보가 울리기 직전입니다. '처음부터 다시'를 눌러 주세요.")
      } else {
        stamp('삐빅!', true)
        setDoorNote(`${r.note} 남은 기회 ${MAX_DOOR - used}번.`)
      }
    } catch (err) {
      setDoorNote(err instanceof Error ? err.message : '입력하지 못했습니다. 다시 눌러 주세요.')
    }
  }

  function reset() {
    if (busy) return
    setQuery(BASE_WORDS.join(' '))
    setTurns([])
    setCur(0)
    setError('')
    setCode('')
    setDoorTries(0)
    setDoorNote('')
    setSolved(false)
    setHints(0)
    setSeen([])
    setPanel('answer')
    setLook(null)
    setPressed(false)
    setSame(false)
  }

  // 고 선생의 표정. 받은 문서에 따라 달라진다
  let face: Face = 'calm'
  let mood = `검색된 문서 ${TOP_K}건만 읽습니다. 융통성은 없습니다`
  if (solved) {
    face = 'happy'
    mood = '퇴근 준비를 합니다'
  } else if (busy) {
    face = 'reading'
    mood = '책장을 넘기고 있습니다'
  } else if (last?.result.kind === 'correct') {
    face = 'happy'
    mood = '근거 두 건을 나란히 펴 놓고 뿌듯해합니다'
  } else if (last?.result.kind === 'stale') {
    face = 'sure'
    mood = '자신만만. 문서 날짜는 보지 않았습니다'
  } else if (last?.result.kind === 'partial') {
    face = 'puzzled'
    mood = '갸웃. 받은 문서에 빠진 조각이 있습니다'
  } else if (last?.result.kind === 'none') {
    face = 'puzzled'
    mood = '빈손입니다. 지어내지는 않습니다'
  }

  if (!busy && dread === 3) mood = '퇴근 준비를 합니다. 뒤에 선 셋은 못 본 모양입니다'
  else if (!busy && dread === 2) mood = `${mood}. 벽 사진 속에 한 사람만 남았습니다`
  else if (!busy && dread === 1) mood = `${mood}. 벽 사진 속 사람이 둘뿐입니다`

  let coach = `낱말 쪽지를 고르고 '이 낱말로 찾아 주세요'를 누르세요. 낱말과 가까운 문서 ${TOP_K}권만 고 선생에게 전달되고, 고 선생은 그 ${TOP_K}권만 읽고 답합니다. 새 낱말은 자료실을 눌러 찾습니다.`
  if (solved) coach = '탈출 완료. 무엇이 검색되느냐가 AI의 답을 결정합니다.'
  else if (last?.result.kind === 'correct') coach = "고 선생이 근거 두 개로 답했습니다. '비상문 열기'를 눌러 그 번호를 입력하세요."
  else if (last?.result.kind === 'stale') {
    // 어디를 보면 되는지까지 짚어 준다. 스티커를 봤으면 거기 적힌 문서 이름을, 아직이면 스티커를 가리킨다
    const next = seen.includes('sticker')
      ? "옛 안내문에도 있는 낱말(비상문, 비밀번호)을 빼고, 스티커에 적힌 문서 이름 '시설 관리 공지'로 찾아보세요."
      : '비상문에 붙은 스티커를 살펴보세요. 바뀐 번호가 어느 문서에 있는지 적혀 있습니다.'
    coach =
      (last.result.cut?.length ?? 0) > 0
        ? `고 선생은 자신 있게 답했지만 문서 날짜를 보세요. 옛 안내문이 ${TOP_K}건 자리를 다 차지했고, 빗금 친 책은 검색되고도 잘렸습니다. ${next}`
        : `고 선생은 자신 있게 답했지만 문서 날짜를 보세요. 검색어와 가까운 ${TOP_K}건만 전달되는데, 옛 안내문이 그 자리를 차지했습니다. ${next}`
  }
  else if (last?.result.kind === 'partial') {
    // 빠진 조각은 개관 연도다. 임베딩 검색에서는 '개관'이나 '연혁' 하나만 넣으면 연혁 문서가 다른 문서에 밀리는 일이 잦아, 둘을 함께 넣게 안내한다
    const both = last.query.includes('개관') && last.query.includes('연혁')
    const unseen = !seen.includes('photo') || !seen.includes('cart')
    if ((last.result.cut?.length ?? 0) > 0)
      coach = "검색됐지만 잘린 문서가 있습니다. 옛 안내문에도 있는 '비상문', '비밀번호'부터 빼서 필요한 문서만 잡히게 해 보세요."
    else if (both) coach = "'개관'과 '연혁'을 넣었는데도 연혁 문서가 밀렸습니다. 낱말이 많으면 검색이 흐려집니다. 문서 이름과 '개관', '연혁'만 남겨 보세요."
    else if (unseen) coach = "고 선생이 모른다고 한 것은 개관 연도입니다. 벽에 걸린 사진과 반납 수레를 살펴 낱말을 찾고, '개관'과 '연혁'을 둘 다 검색어에 넣어 보세요."
    else coach = "고 선생이 모른다고 한 것은 개관 연도입니다. '개관'과 '연혁'을 둘 다 검색어에 넣어 보세요. 하나만 넣으면 연혁 문서가 다른 문서에 밀릴 수 있습니다."
  }
  else if (last?.result.kind === 'none') coach = "관련 문서가 잡히지 않았습니다. '자료 없음'은 지어내지 않은 올바른 답입니다. 다른 낱말로 검색하세요."
  else if (last) coach = '고 선생의 답과 근거 문서를 확인하고, 검색어를 바꿔 보세요.'

  // 네 번 찾고도 정답이 없거나 비상문을 두 번 틀리면 막힌 것으로 보고 힌트를 권한다
  const stuck = !solved && ((turns.length >= 4 && !gotBoth) || doorTries >= 2)
  const press = shown ? pressLine(shown.result) : undefined

  return (
    <div className="proto">
      <Mission
        goal={
          <>
            문서 {DOC_COUNT}건이 든 서가에서 <mark>비상문 비밀번호 4자리</mark>를 알아내세요.
          </>
        }
        steps={['검색에 쓸 낱말 찾기', `고 선생이 받은 ${TOP_K}건을 보고 검색어 다듬기`, '비상문에 비밀번호 입력']}
        step={step}
        why="문서를 찾아 답하는 AI(RAG)는 검색된 문서만큼만 정확합니다."
      />

      {usingMock && demoControls && (
        <div className="proto-bar">
          <span className="mono">시연용 대본으로 응답 중</span>
          <div className="ctl">
            <span>다음 검색의 서버 상태 (시연용)</span>
            <span className="seg" role="group" aria-label="다음 검색의 서버 상태">
              {(['ok', 'slow', 'error'] as const).map((v) => (
                <button key={v} type="button" aria-pressed={net === v} onClick={() => setNet(v)}>
                  {v === 'ok' ? '정상' : v === 'slow' ? '느림' : '오류'}
                </button>
              ))}
            </span>
          </div>
        </div>
      )}

      <div className="proto-body">
        {/* 하드 모드: 처음 들어설 때는 핏물이 없고, 진행할수록 방 화면 위에서 핏물이 흘러내린다. 방을 풀면 굵은 핏줄기가 화면을 덮는다 */}
        <RoomDread level={hard ? dread : 0} calm={calm} soaked={hard && solved} />
        <div className="room">
          <div className="suspect-bar">
            <Portrait who="go" face={face} />
            <div className="suspect-now">
              <b>고 선생</b> <span className="muted">AI 사서</span>
              <div className="mood" role="status">
                {mood}
              </div>
            </div>
            <div className="sound">
              <span className="pill plan dup">검색 {turns.length}회</span>
              <span className={doorTries > 0 && !solved ? 'pill need' : 'pill plan'}>
                문 입력 {doorTries} / {MAX_DOOR}
              </span>
            </div>
          </div>

          <div className="room-scene">
            {/* 자료실: 방을 눌러 낱말과 단서를 찾는다. 서가는 검색 결과에 따라 바뀐다 */}
            <Archive
              spots={SPOTS}
              seen={seen}
              count={DOC_COUNT}
              given={busy ? [] : (shown?.result.docs.map((d) => d.id) ?? [])}
              cut={busy ? [] : (shown?.result.cut ?? [])}
              busy={busy}
              face={face}
              mood={mood}
              calm={calm}
              showSpots={showSpots}
              shade={shade}
              dread={dread}
              doorOpen={solved}
              burst={burst}
              onInspect={inspect}
              onDoor={() => setPanel('door')}
              onTalk={talk}
            />
            {/* 전체 화면 방식에서는 표정 설명을 장면 밖에 한 번 더 그린다. 장면 위를 흐르는 핏물이 글을 가리지 않게 판과 같은 높이에 띄운다 */}
            <p className="stage-mood">{mood}</p>
            <div className="scene-bar">
              <span>
                <b>자료실</b> <span className="muted">눈에 띄는 곳을 눌러 살펴보세요</span>
              </span>
              <InMenu>
              <span className="scene-ctl">
                <button type="button" className="toggle" aria-pressed={showSpots} onClick={() => setShowSpots((v) => !v)}>
                  살펴볼 곳 표시
                </button>
                {flicker && (
                  <button type="button" className="toggle" aria-pressed={calm} onClick={() => setCalm((v) => !v)}>
                    깜빡임 끄기
                  </button>
                )}
              </span>
              </InMenu>
            </div>
            {shown && !busy && (
              <p className="bookcase-legend shelf-legend" aria-hidden="true">
                <span className="key given" /> 고 선생이 받은 책
                {(shown.result.cut?.length ?? 0) > 0 && (
                  <>
                    <span className="key cut" /> 검색됐지만 잘린 책
                  </>
                )}
              </p>
            )}

            {/* 화면이 작으면 그림 속 물건을 누르기 어렵다. 같은 곳을 단추로도 고를 수 있게 한다 */}
            <div className={showSpots ? 'spot-list on' : 'spot-list'} role="group" aria-label="살펴볼 곳 목록">
              {SPOTS.map((s) => (
                <button key={s.id} type="button" className="toggle" onClick={() => inspect(s)}>
                  {seen.includes(s.id) ? '✓ ' : ''}
                  {s.label}
                </button>
              ))}
              <button type="button" className="toggle" onClick={() => setPanel('door')}>
                {solved ? '✓ ' : ''}비상문 키패드
              </button>
            </div>
          </div>

          <div className="room-act">
            {/* 대화창: 살펴본 곳, 비상문 키패드, 고 선생의 답이 같은 자리에 뜬다 */}
            <div className="dlg" aria-live="polite">
              {panel === 'look' && look ? (
                <>
                  <span className="dlg-name me">나 · {look.spot.label}</span>
                  {/* 벽 사진은 크게 보여 준다. 장면 안 액자는 작아서 사람이 줄어든 것이 잘 안 보인다 */}
                  {look.spot.id === 'photo' && <ArchivePhoto key={dread} uid="apl" dread={dread} old className="look-photo" role="img" aria-label="미술관 현관 앞에 선 사람들의 바랜 기념 사진" />}
                  <p>
                    {look.spot.note}
                    {look.spot.id === 'photo' && PHOTO_NOW[dread]}
                    {look.spot.id === 'aisle' && AISLE_NOW[dread]}
                  </p>
                  {look.spot.word && (
                    <div className={look.fresh ? 'found-card fresh' : 'found-card'}>
                      <span className="mono">{look.fresh ? '낱말 쪽지 획득' : '이미 챙긴 낱말'}</span>
                      <b>{look.spot.word2 ? `${look.spot.word} · ${look.spot.word2}` : look.spot.word}</b>
                      <span className="found-add">
                        {[look.spot.word, look.spot.word2]
                          .filter((w): w is string => w !== undefined)
                          .map((w) => (
                            <button key={w} type="button" className="toggle" aria-pressed={hasWord(query, w)} onClick={() => toggleWord(w)}>
                              {hasWord(query, w) ? `✓ '${w}' 검색어에 넣음` : `+ '${w}' 검색어에 넣기`}
                            </button>
                          ))}
                      </span>
                    </div>
                  )}
                  {look.spot.memo && (
                    <div className={look.fresh ? 'found-card fresh' : 'found-card'}>
                      <span className="mono">{look.fresh ? '수첩에 적음' : '수첩에 적어 둔 것'}</span>
                      <span>{look.spot.memo}</span>
                    </div>
                  )}
                </>
              ) : panel === 'door' ? (
                <>
                  <span className="dlg-name me">비상문 키패드</span>
                  <p>비밀번호 네 자리를 누르면 문이 열려요. 기회는 {MAX_DOOR}번이에요.</p>
                  <form className="drawer-row" onSubmit={(e) => void tryDoor(e)}>
                    <label htmlFor="door-input" className="sr-only">
                      비밀번호 4자리
                    </label>
                    <input
                      id="door-input"
                      className="code-input"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      placeholder="0000"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    />
                    <button className="btn" type="submit" disabled={doorLocked}>
                      문 열기
                    </button>
                  </form>
                  <div className={solved ? 'verdict good' : 'verdict bad'} role="status">
                    {doorNote}
                  </div>
                </>
              ) : busy ? (
                <>
                  <span className="dlg-name">고 선생</span>
                  <p className="flipping">
                    <BookFlip />
                    서가 {DOC_COUNT}권에서 낱말과 가까운 {TOP_K}권을 고르는 중입니다
                  </p>
                </>
              ) : error ? (
                <>
                  <span className="dlg-name">자료실</span>
                  <p role="alert">{error}</p>
                  <button className="btn ghost small gap-top" type="button" onClick={() => void search()}>
                    다시 검색하기
                  </button>
                </>
              ) : shown ? (
                <>
                  <span className="dlg-name">
                    고 선생 · {Math.min(cur, turns.length - 1) + 1}번째 답{pressed ? ' · 캐물음' : ''}
                  </span>
                  {pressed && press ? (
                    <>
                      <p className="dlg-q">나: {press.ask}</p>
                      <p>{press.reply}</p>
                    </>
                  ) : (
                    <>
                      <div className="retrieved">
                        <p>
                          <b>"{shown.query}"</b> 검색 결과 {shown.result.found}건
                          {shown.result.found > shown.result.docs.length && (
                            <>
                              {' '}
                              중 앞의 {shown.result.docs.length}건만 전달됨. <span className="cut">나머지 {shown.result.found - shown.result.docs.length}건은 잘림</span>
                            </>
                          )}
                        </p>
                        {shown.result.docs.length > 0 && (
                          <ol>
                            {shown.result.docs.map((d) => (
                              <li key={d.id}>
                                {d.title} <span className="mono">{d.date}</span>
                                {d.score !== undefined && shown.result.search !== 'keyword' && <span className="score">유사도 {d.score.toFixed(2)}</span>}
                              </li>
                            ))}
                          </ol>
                        )}
                        {shown.result.search && shown.result.search !== 'none' && (
                          <p className="how">
                            {shown.result.search === 'keyword' ? '낱말이 겹치는 문서를 찾는 검색' : '뜻이 가까운 문서를 찾는 임베딩 검색'}
                            {shown.result.search === 'pgvector' && ' · pgvector'}
                          </p>
                        )}
                      </div>
                      <p>{shown.result.reply}</p>
                      <p className="dlg-cite">
                        {shown.result.sources.length > 0 ? (
                          shown.result.sources.map((s) => (
                            <span className="chip src" key={s.id}>
                              근거: {s.label}
                            </span>
                          ))
                        ) : (
                          <span className="chip nosrc">근거 없음: 받은 문서에 없는 내용</span>
                        )}
                        {shown.result.engine === 'gemini' && <span className="chip">Gemini가 답함 · 숫자와 근거는 코드가 검사</span>}
                      </p>
                      {shown.result.guard && <p className="guard-note">{guardNote(shown.result.guard)}</p>}
                    </>
                  )}
                </>
              ) : (
                <>
                  <VoiceLine text={GO_GREETING} />
                  <span className="dlg-name">고 선생</span>
                  <p>{GO_GREETING}</p>
                  <ol className="rag-flow" aria-label="검색이 답이 되는 순서">
                    <li>
                      <b>1</b> 아래에서 낱말을 고릅니다
                    </li>
                    <li>
                      <b>2</b> 서가 {DOC_COUNT}권 중 낱말과 가까운 {TOP_K}권만 전달됩니다
                    </li>
                    <li>
                      <b>3</b> 고 선생은 그 {TOP_K}권만 읽고 답합니다
                    </li>
                  </ol>
                </>
              )}
            </div>

            <div className="choices">
              {turns.length > 1 && panel === 'answer' && !busy && (
                <div className="stmt-nav">
                  <button type="button" className="toggle" onClick={() => { setCur((c) => (Math.min(c, turns.length - 1) + turns.length - 1) % turns.length); setPressed(false) }}>
                    ◀ 앞 답
                  </button>
                  <span className="mono">
                    답 {Math.min(cur, turns.length - 1) + 1}/{turns.length}
                  </span>
                  <button type="button" className="toggle" onClick={() => { setCur((c) => (Math.min(c, turns.length - 1) + 1) % turns.length); setPressed(false) }}>
                    다음 답 ▶
                  </button>
                </div>
              )}
              <form className="ask-words" onSubmit={(e) => void search(e)}>
                <label htmlFor="search-input" className="choices-q">
                  고 선생에게 줄 낱말. 쪽지를 눌러 넣고(✓) 빼요(+)
                </label>
                <div className="word-chips" role="group" aria-label="낱말 쪽지">
                  {words.map((w) => (
                    <button key={w} type="button" className="toggle" aria-pressed={hasWord(query, w)} onClick={() => toggleWord(w)}>
                      <span aria-hidden="true">{hasWord(query, w) ? '✓ ' : '+ '}</span>
                      {w}
                    </button>
                  ))}
                </div>
                <div className="search-row">
                  <input
                    ref={inputRef}
                    id="search-input"
                    type="search"
                    autoComplete="off"
                    enterKeyHint="search"
                    maxLength={MAX_QUERY}
                    placeholder="찾을 낱말"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setSame(false)
                    }}
                  />
                  <button className="btn" type="submit" disabled={busy || query.trim() === ''}>
                    {busy ? '찾는 중' : '이 낱말로 찾아 주세요'}
                  </button>
                </div>
                {same && (
                  <p className="same-note" role="status">
                    방금과 같은 낱말이에요. 낱말이 같으면 고 선생이 받는 {TOP_K}권도 같아요. 쪽지를 넣거나 빼서 낱말을 바꿔 보세요.
                  </p>
                )}
                {!usingMock && <p className="privacy-note">입력한 말은 분석에 쓰여요. 개인정보는 넣지 마세요.</p>}
              </form>
              <div className="act-row">
                <button
                  type="button"
                  className="act"
                  disabled={!shown || busy}
                  onClick={() => {
                    setPanel('answer')
                    setPressed((v) => panel !== 'answer' || !v)
                  }}
                >
                  {pressed && panel === 'answer' ? '답 다시 보기' : '더 캐묻기'}
                </button>
                <button type="button" className="act present" onClick={() => setPanel('door')}>
                  비상문 열기
                </button>
              </div>
            </div>

            <Coach className="in-room" text={coach} hints={HINTS} opened={hints} onOpen={() => setHints((h) => Math.min(h + 1, HINTS.length))} done={solved} stuck={stuck} />
          </div>
        </div>

        <aside className="side">
          {/* 넓은 화면에서는 다음 수 안내를 스크롤을 따라오는 오른쪽 칸 맨 위에 둔다 */}
          <div className="side-coach">
            <Coach text={coach} hints={HINTS} opened={hints} onOpen={() => setHints((h) => Math.min(h + 1, HINTS.length))} done={solved} stuck={stuck} />
          </div>
          <div>
            <h3>
              수첩 <span className="mono muted">낱말 {words.length}개</span>
            </h3>
            <p className="desc">자료실에서 찾은 낱말과 단서입니다.</p>
            <div className="bag-items gap-top">
              {words.map((w) => (
                <span className="chip" key={w}>
                  {w}
                </span>
              ))}
            </div>
            {memos.length > 0 && (
              <ul className="notebook gap-top">
                {memos.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3>
              검색 기록 <span className="mono muted">{turns.length}회</span>
            </h3>
            <p className="fine">{usingMock ? '시연용 대본이라 서버에는 기록되지 않습니다.' : '서버가 답한 검색어와 답은 이름 없이 DB에 기록됩니다.'}</p>
            <div className="log">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>검색어</th>
                    <th>결과</th>
                  </tr>
                </thead>
                <tbody>
                  {turns.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="muted">
                        대출 기록이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    turns.map((t, i) => (
                      <tr key={i}>
                        <td>{i + 1}</td>
                        <td>{t.query}</td>
                        <td>{t.result.kind ? KIND_LABEL[t.result.kind] : '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <ResetButton onClick={reset} disabled={busy} need={doorTries >= MAX_DOOR && !solved} />
          </div>
        </aside>
      </div>
    </div>
  )
}
