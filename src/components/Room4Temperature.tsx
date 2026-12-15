// 방 4 · 온도의 방 (보존실)
// 조절기 AI에게 같은 질문을 세 번 던지며 temperature를 돌려 본다.
// 기록 자물쇠는 맞는 숫자가, 창작 자물쇠는 서로 다른 제목 세 개가 있어야 열린다.
import { useEffect, useRef, useState } from 'react'
import { askTemperature, checkRecord, usingMock } from '../api'
import type { RoomStats } from '../game/progress'
import { QUESTIONS } from '../mock/room4'
import type { TempKind, TempResult } from '../mock/room4'
import { Coach, Mission } from './Guide'
import { useHardMode } from '../game/mode'
import { recordTemp } from '../game/variant'
import type { Dread } from './Portrait'
import RoomDread from './RoomDread'
import { InMenu } from './StageMenu'
import { useFoldAway } from '../game/stageMenu'

// 보존 점검표의 온도는 판마다 다르다
const cardText = (text: string) => text.replace('{temp}', String(recordTemp()))

const HINTS = [
  '온도를 0에 두고 보존 온도를 물어보세요. 세 번 다 같은 답이 나옵니다. 그 답을 기록 자물쇠에 넣어 보세요.',
  '같은 답이 반복된다고 맞는 답은 아닙니다. 조절기는 점검표를 받은 적이 없습니다. 보존실 서랍을 열어 보세요.',
  '창작 자물쇠는 서로 다른 제목 세 개를 원합니다. 온도 0에서는 같은 제목만 나옵니다. 1 안팎으로 올려 보세요. 한 번에 안 되면 다시 묻거나 조금 더 올리세요.',
]

const SPOTS = [
  {
    id: 'drawer',
    label: '보존실 서랍',
    note: '서랍 안쪽에 코팅된 종이가 붙어 있어요.',
    // {temp}에는 이번 판의 보존 온도가 들어간다 (src/game/variant.ts)
    card: { label: '보존 점검표 (2026년 11월)', text: "작품 '새벽 등대'는 컬러 사진 인화지라 저온 보존. 적정 보존 온도 {temp}도, 습도 40%. 조절기에는 아직 입력하지 않음." },
    icon: 'M5 12h30v18H5zM5 21h30M17 16h6M17 26h6',
  },
  {
    id: 'memo',
    label: '조절기 옆 쪽지',
    note: '전임 보존 담당이 붙여 둔 쪽지예요.',
    card: { label: '쪽지', text: '"다이얼은 답의 온도. 낮추면 얌전해지고 올리면 수다스러워짐. 얌전하다고 맞는 건 아님. 세 번씩 물어볼 것."' },
    icon: 'M8 6h24v22l-8 8H8zM24 36v-8h8M13 14h14M13 20h10',
  },
  {
    id: 'locks',
    label: '문 옆 자물쇠 안내판',
    note: '자물쇠가 두 개 달려 있어요.',
    card: { label: '자물쇠 안내', text: '기록 자물쇠: 이 방 작품의 보존 온도를 숫자로 입력. 창작 자물쇠: 낱말 "빛"이 들어간, 서로 다른 전시 제목 세 개를 한 번에 걸 것.' },
    icon: 'M11 18h18v16H11zM15 18v-5a5 5 0 0 1 10 0v5M20 24v5',
  },
]

// 모델 이름을 화면에 적을 말로 바꾼다 (gemini-3.1-flash-lite → Gemini 3.1 Flash-Lite)
const modelName = (id?: string) =>
  id ? id.replace(/^gemini-/, 'Gemini ').replace(/-(\w)/g, (_, c: string) => ` ${c.toUpperCase()}`).replace('Flash Lite', 'Flash-Lite') : 'Gemini'

type Mood = 'stiff' | 'easy' | 'dizzy'
const moodOf = (t: number): Mood => (t <= 0.3 ? 'stiff' : t < 1.5 ? 'easy' : 'dizzy')
const MOOD_TEXT: Record<Mood, string> = {
  stiff: '꼿꼿합니다. 가장 그럴듯한 답 하나만 고릅니다',
  easy: '느긋합니다. 그럴듯한 답 사이에서 골라 말합니다',
  dizzy: '들떠 있습니다. 덜 그럴듯한 답까지 집어 듭니다',
}

// 벽에 붙은 조절기. 화면의 얼굴과 다이얼 바늘이 온도에 따라 바뀐다
// 하드 모드(별관은 본관보다 무섭다): 들어서자마자 입김이 나오고, 조절기에 묻기 시작하면 비닐 속에서 손과 얼굴이 밀고 나오고
// 랙 사이에 그림자가 서며 화면에 다른 얼굴이 스친다. 자물쇠를 열면 조절기가 서리에 덮이고 화면 속 얼굴이 웃음을 멈추지 않는다
const DREAD_LINE: Record<Dread, string> = {
  0: '',
  1: '입김이 하얗게 나옵니다. 랙 사이에서 비닐이 바스락거립니다',
  2: '비닐에 싸인 작품 속에서 무언가 손바닥을 댑니다. 조절기 옆에 누가 서 있습니다',
  3: '서리가 조절기를 덮었습니다. 화면 속 얼굴이 웃음을 멈추지 않습니다',
}

function Device({ t, mood, busy, dread = 0 }: { t: number; mood: Mood; busy: boolean; dread?: Dread }) {
  const angle = -120 + (t / 2) * 240
  return (
    <svg viewBox="0 0 320 220" role="img" aria-label={`조절기 모락. 다이얼 ${t.toFixed(1)}${dread ? `. ${DREAD_LINE[dread]}` : ''}`} className={dread ? `device dread-${dread}` : 'device'}>
      <defs>
        <filter id="morak-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* 손그림 몸체(ChatGPT Images 2.0). 화면 얼굴·바늘·숫자·막대만 값에 따라 그 위에 그린다 */}
      {/* 가장자리를 흐려 방 배경 그림에 스며들게 한다 */}
      <mask id="morak-feather" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="220">
        <rect x="10" y="8" width="300" height="204" fill="#fff" filter="url(#morak-soft)" />
      </mask>
      <filter id="morak-soft" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation="6" />
      </filter>
      <image href={dread === 3 ? '/art/dev/morak-frost.webp' : '/art/dev/morak.webp'} width="320" height="220" preserveAspectRatio="none" mask="url(#morak-feather)" />
      {/* 2단계부터 조절기 옆에 그림자가 반쯤 숨어 서 있다(패널 바깥만 보이게 자른다). 3단계에는 반대편에도 */}
      <clipPath id="morak-out">
        <rect x="301" y="0" width="19" height="220" />
        <rect x="0" y="0" width="20" height="220" />
      </clipPath>
      {dread >= 2 && (
        <g clipPath="url(#morak-out)" className="wraith-in">
          <image href="/art/fx/wraith-1.webp" x="291" y="8" width="44" height="196" preserveAspectRatio="none" style={{ filter: 'brightness(.5) contrast(1.2)' }} />
          {dread === 3 && <image href="/art/fx/wraith-3.webp" x="-14" y="14" width="42" height="193" preserveAspectRatio="none" style={{ filter: 'brightness(.5) contrast(1.2)' }} />}
        </g>
      )}
      {dread >= 2 && (
        <svg x="44" y="34" width="145" height="94" viewBox="0 0 512 384" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <image href="/art/fx/screen-ghost.webp" width="512" height="384" className={dread === 3 ? 'ghost-flash often' : 'ghost-flash'} style={{ mixBlendMode: 'screen' }} />
        </svg>
      )}
      <g transform="translate(116.5 81) scale(.95) translate(-113 -82)" filter="url(#morak-glow)">
        <g stroke="#7fe0c0" strokeWidth="4" strokeLinecap="round" fill="none" className={busy ? 'device-face busy' : 'device-face'}>
          {dread === 3 ? (
            <>
              {/* 텅 빈 눈과 귀까지 찢어진 웃음 */}
              <circle cx="81" cy="70" r="9" />
              <circle cx="145" cy="70" r="9" />
              <circle cx="83" cy="72" r="1.500" fill="#7fe0c0" />
              <circle cx="143" cy="72" r="1.500" fill="#7fe0c0" />
              <path d="M58 94q55 40 110 0" />
              <path d="M72 101v8M86 106v10M100 109v10M114 110v10M128 109v10M142 106v10M156 101v8" strokeWidth="2.500" />
            </>
          ) : mood === 'dizzy' ? (
            <>
              <path d="M74 64l14 14M88 64l-14 14M138 64l14 14M152 64l-14 14" />
              <path d="M84 106q8-10 16 0t16 0 16 0" />
            </>
          ) : (
            <>
              <path d={mood === 'stiff' ? 'M72 72h18M136 72h18' : 'M72 74q9-10 18 0M136 74q9-10 18 0'} />
              <path d={mood === 'stiff' ? 'M92 106h42' : 'M90 100q23 16 46 0'} />
            </>
          )}
        </g>
      </g>
      <text x="116.500" y="146" textAnchor="middle" fontSize="9.500" fontWeight="700" fontFamily="var(--f-mono)" fill="#3a4148" opacity=".9">
        조절기 모락
      </text>
      {/* 다이얼: 눈금은 그림에 있다(8시 0, 12시 1, 4시 2) */}
      <text x="225" y="97" textAnchor="middle" fontSize="8" fontFamily="var(--f-mono)" fill="#3a4148">
        0
      </text>
      <text x="262.500" y="97" textAnchor="middle" fontSize="8" fontFamily="var(--f-mono)" fill="#3a4148">
        2
      </text>
      <g transform={`rotate(${angle} 243.700 81.700)`} className="device-needle">
        <g className="needle-shiver">
          <line x1="243.700" y1="86" x2="243.700" y2="54" stroke="#b8321d" strokeWidth="3.500" strokeLinecap="round" />
        </g>
      </g>
      <circle cx="243.700" cy="81.700" r="4.500" fill="#23282e" stroke="#8a9096" strokeWidth="1" />
      <text x="243" y="172.500" textAnchor="middle" fontSize="14" fontWeight="700" fontFamily="var(--f-mono)" fill="#7fe0c0" filter="url(#morak-glow)">
        {t.toFixed(1)}
      </text>
      <rect x="47" y="159" width={Math.max(3, (t / 2) * 140)} height="17" rx="2" fill={mood === 'dizzy' ? '#bf2f1b' : mood === 'easy' ? '#d9a514' : '#2b6f9c'} opacity=".88" />
    </svg>
  )
}

interface LogRow {
  kind: TempKind
  t: number
  distinct: number
  engine: string
}

export default function Room4Temperature({ onSolved }: { onSolved: (s: RoomStats) => void }) {
  const [found, setFound] = useState<string[]>([])
  const [look, setLook] = useState<{ title: string; text: string; card: { label: string; text: string }; fresh: boolean } | null>(null)
  // 살펴본 결과 칸은 접어서 아래 목록에 자리를 내줄 수 있다. 새로 살펴보면 다시 펼쳐진다
  const [lookFolded, setLookFolded] = useState(false)
  useFoldAway(look !== null && !lookFolded, setLookFolded)
  const [kind, setKind] = useState<TempKind>('record')
  const [t, setT] = useState(0)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<TempResult | null>(null)
  const [lastTitle, setLastTitle] = useState<TempResult | null>(null)
  const [lastRecord, setLastRecord] = useState<TempResult | null>(null)
  const [log, setLog] = useState<LogRow[]>([])
  const [value, setValue] = useState('')
  const [recordOpen, setRecordOpen] = useState(false)
  const [titleOpen, setTitleOpen] = useState(false)
  const [tries, setTries] = useState(0)
  const [hints, setHints] = useState(0)
  // 왼쪽 판의 참고 자료 칸은 접어 둘 수 있다
  const [folded, setFolded] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [good, setGood] = useState(false)
  const [burst, setBurst] = useState<{ text: string; bad: boolean } | null>(null)
  const burstTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(burstTimer.current), [])
  const [calmPref, setCalm] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  // 깜빡임 연출은 하드 모드에만 있다. 일반 모드에서는 늘 꺼 두고 끄는 단추도 보이지 않는다
  const flicker = useHardMode()
  const calm = calmPref || !flicker

  const solved = recordOpen && titleOpen
  const mood = moodOf(t)
  const askedRecordCold = log.some((l) => l.kind === 'record' && l.t <= 0.3)
  const hard = useHardMode() // 하드 모드에서만 보존실이 변한다
  const dread: Dread = !hard ? 0 : recordOpen || titleOpen ? 3 : log.length > 0 ? 2 : 1

  function stamp(text: string, bad: boolean) {
    setBurst({ text, bad })
    clearTimeout(burstTimer.current)
    burstTimer.current = setTimeout(() => setBurst(null), 1800)
  }

  function finish(nextRecord: boolean, nextTitle: boolean, nextTries: number) {
    if (nextRecord && nextTitle) onSolved({ tries: nextTries, hints })
  }

  function inspect(i: number) {
    const s = SPOTS[i]
    const fresh = !found.includes(s.id)
    if (fresh) setFound((p) => [...p, s.id])
    setLook({ title: s.label, text: s.note, card: s.card, fresh })
    setLookFolded(false)
  }

  async function ask() {
    if (busy) return
    setBusy(true)
    setFeedback('')
    const n = tries + 1
    setTries(n)
    try {
      const r = await askTemperature(kind, t, log.filter((l) => l.kind === kind).length)
      setResult(r)
      if (r.kind === 'title') setLastTitle(r)
      else setLastRecord(r)
      setLog((p) => [...p, { kind: r.kind, t: r.temperature, distinct: r.distinct, engine: r.engine }])
      stamp(r.distinct === 1 ? '셋 다 같음!' : r.distinct === 3 ? '셋 다 다름!' : '둘이 같음!', false)
    } finally {
      setBusy(false)
    }
  }

  async function tryRecord() {
    if (busy || recordOpen || value.trim() === '') return
    setBusy(true)
    const n = tries + 1
    setTries(n)
    try {
      const r = await checkRecord(value)
      if (r.correct) {
        setRecordOpen(true)
        setGood(true)
        setFeedback('철컥. 기록 자물쇠가 열렸습니다. 조절기의 답이 아니라 점검표의 숫자가 맞았습니다.')
        stamp('철컥!', false)
        finish(true, titleOpen, n)
      } else {
        setGood(false)
        // 조절기가 방금 한 답을 그대로 넣었다면 그 점을 짚어 준다
        const echoed = lastRecord?.numbers?.includes(Number(value.replace(/\D/g, '')))
        setFeedback(echoed ? '삐빅. 조절기가 자신 있게 되풀이한 답이라고 맞는 답은 아닙니다. 조절기는 점검표를 받은 적이 없습니다. 보존실 어딘가에 기록이 있습니다.' : r.note)
        stamp('삐빅!', true)
      }
    } finally {
      setBusy(false)
    }
  }

  function hangTitles() {
    if (!lastTitle || titleOpen) return
    const n = tries + 1
    setTries(n)
    if (lastTitle.pass) {
      setTitleOpen(true)
      setGood(true)
      setFeedback('철컥. 창작 자물쇠가 열렸습니다. 서로 다른 제목 세 개가 걸렸습니다.')
      stamp('철컥!', false)
      finish(recordOpen, true, n)
      return
    }
    setGood(false)
    stamp('삐빅!', true)
    if (lastTitle.distinct < 3) setFeedback(`삐빅. 서로 다른 제목이 ${lastTitle.distinct}개뿐입니다. 온도가 낮으면 같은 제목이 되풀이됩니다.`)
    else setFeedback('삐빅. 낱말 "빛"이 빠진 제목이 있습니다. 온도가 너무 높으면 부탁한 조건에서 벗어납니다.')
  }

  const step = solved ? 4 : !askedRecordCold && !recordOpen ? 1 : !recordOpen ? 2 : 3
  // 여섯 번 넘게 묻거나 걸고도 자물쇠가 남아 있으면 막힌 것으로 보고 힌트를 권한다
  const stuck = !solved && tries >= 6
  let coach = '다이얼을 0에 두고 보존 온도를 세 번 물어보세요. 그다음 다이얼을 올려 다시 물어 답이 어떻게 달라지는지 보세요.'
  if (solved) coach = '탈출 준비 끝. 온도는 답의 다양성을 바꿀 뿐, 맞는 답을 만들어 주지는 않습니다.'
  else if (recordOpen) coach = '이제 창작 자물쇠입니다. 질문을 "전시 제목 짓기"로 바꾸고, 서로 다른 제목 세 개가 나오는 온도를 찾아 거세요.'
  else if (askedRecordCold && !found.includes('drawer')) coach = '조절기는 세 번 다 같은 답을 했습니다. 그런데 조절기는 점검표를 받은 적이 없습니다. 보존실을 뒤져 기록을 찾으세요.'
  else if (found.includes('drawer')) coach = '점검표를 찾았습니다. 조절기의 답과 점검표의 숫자 중 무엇을 기록 자물쇠에 넣어야 할까요?'

  return (
    <div className="proto">
      <Mission
        goal={
          <>
            조절기의 다이얼을 돌려 가며 물어 <mark>자물쇠 두 개</mark>를 여세요.
          </>
        }
        steps={['같은 질문을 세 번 묻기', '기록 자물쇠: 맞는 보존 온도', '창작 자물쇠: 서로 다른 제목 세 개']}
        step={step}
        why="temperature는 AI가 다음 낱말을 고를 때 얼마나 모험할지 정하는 값입니다. 정확한 일과 다양한 일에 맞는 값이 다릅니다."
      />

      <div className="proto-body cards-first">
        {/* 하드 모드: 방 화면 전체에 핏물이 흘러내린다. 방을 풀면 굵은 핏줄기가 화면을 덮는다 */}
        <RoomDread level={(Math.max(0, dread - 1)) as Dread} calm={calm} soaked={hard && solved} />
        <div className="room">
          <div className="suspect-bar">
            <div className="suspect-now">
              <b>모락</b> <span className="muted">보존실 조절기 AI · 다이얼 {t.toFixed(1)}</span>
              <div className="mood" role="status">
                {MOOD_TEXT[mood]}
              </div>
            </div>
            <div className="sound">
              <span className={recordOpen ? 'pill ok dup' : 'pill plan dup'}>기록 자물쇠 {recordOpen ? '열림' : '잠김'}</span>
              <span className={titleOpen ? 'pill ok dup' : 'pill plan dup'}>창작 자물쇠 {titleOpen ? '열림' : '잠김'}</span>
            </div>
          </div>

          <div className="room-scene">
            <div className={`gallery lab${calm ? ' calm' : ''}${dread ? ` dread-${dread}` : ''}`}>
              <span className="gallery-tube" aria-hidden="true" />
              {/* 랙 사이에 선 그림자. 3단계에는 반대편에도 하나 더 */}
              {dread >= 2 && <img className="annex-wraith left" src="/art/fx/wraith-1.webp" alt="" aria-hidden="true" />}
              {dread === 3 && <img className="annex-wraith right near" src="/art/fx/wraith-2.webp" alt="" aria-hidden="true" />}
              <div className="gallery-stage">
                <Device t={t} mood={mood} busy={busy} dread={dread} />
              </div>
              <p className="gallery-mood">
                {MOOD_TEXT[mood]}
                {dread ? `. ${DREAD_LINE[dread]}` : ''}
              </p>
              {burst && <span className={burst.bad ? 'burst' : 'burst ok'}>{burst.text}</span>}
              <div className="gallery-objs" role="group" aria-label="보존실에서 살펴볼 곳">
                {SPOTS.map((s, i) => (
                  <button key={s.id} type="button" className={found.includes(s.id) ? 'obj done' : 'obj'} onClick={() => inspect(i)}>
                    <svg viewBox="0 0 40 40" aria-hidden="true">
                      <path d={s.icon} />
                    </svg>
                    <span>
                      {found.includes(s.id) ? '✓ ' : ''}
                      {s.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            {/* 전체 화면 방식에서는 표정 설명을 장면 밖에 한 번 더 그린다. 장면 위를 흐르는 핏물이 글을 가리지 않게 판과 같은 높이에 띄운다 */}
            <div className="scene-bar">
              <span>
                <b>보존실</b> <span className="muted">살펴본 곳 {found.length} / {SPOTS.length}</span>
              </span>
              <InMenu>
                {flicker && (
                  <button type="button" className="toggle" aria-pressed={calm} onClick={() => setCalm((v) => !v)}>
                    깜빡임 끄기
                  </button>
                )}
              </InMenu>
            </div>
            <div className={look && lookFolded ? 'scene-look folded' : 'scene-look'} role="status">
              {look ? (
                <>
                  <button type="button" className="fold" aria-expanded={!lookFolded} onClick={() => setLookFolded((v) => !v)}>
                    {lookFolded ? '펼치기' : '접기'}
                  </button>
                  <p>
                    <b>{look.title}</b> {look.text}
                  </p>
                  <div className={look.fresh ? 'found-card fresh' : 'found-card'}>
                    <span className="mono">{look.fresh ? '새로 찾음' : '이미 본 것'}</span>
                    <b>{look.card.label}</b>
                    <span>{cardText(look.card.text)}</span>
                  </div>
                </>
              ) : (
                <p className="muted">보존실을 눌러 살펴보세요. 조절기가 모르는 기록이 어딘가에 있어요.</p>
              )}
            </div>
          </div>

          <div className="room-act">
            <div className="dial">
              <div className="dial-q" role="group" aria-label="조절기에게 물을 것">
                <button type="button" className="toggle" aria-pressed={kind === 'record'} onClick={() => setKind('record')}>
                  보존 온도 묻기
                </button>
                <button type="button" className="toggle" aria-pressed={kind === 'title'} onClick={() => setKind('title')}>
                  전시 제목 짓기
                </button>
              </div>
              <label className="dial-range">
                <span>
                  다이얼 (temperature) <b className="mono">{t.toFixed(1)}</b>
                </span>
                <input type="range" min={0} max={2} step={0.1} value={t} onChange={(e) => setT(Number(e.target.value))} aria-valuetext={`${t.toFixed(1)}. ${MOOD_TEXT[mood]}`} />
                <span className="dial-ends" aria-hidden="true">
                  <span>0 꼿꼿</span>
                  <span>1</span>
                  <span>2 들뜸</span>
                </span>
              </label>
              <div className="dial-presets" role="group" aria-label="다이얼 빠른 선택">
                <span className="dial-name">다이얼</span>
                {[0, 0.5, 1, 1.5, 2].map((v) => (
                  <button key={v} type="button" className="toggle" aria-pressed={t === v} onClick={() => setT(v)}>
                    {v.toFixed(1)}
                    {/* 전체 화면 방식에서는 미는 막대를 감추고 이 단추만 쓴다. 양 끝의 뜻을 단추에 적는다 */}
                    {v === 0 && <small>꼿꼿</small>}
                    {v === 2 && <small>들뜸</small>}
                  </button>
                ))}
              </div>
            </div>

            <div className="dlg" role="status" aria-busy={busy}>
              <span className="dlg-name">조절기 모락 · 같은 질문 세 번</span>
              <p className="stmt">“{QUESTIONS[kind]}”</p>
              {busy ? (
                <p className="muted">모락이 세 번 답하는 중…</p>
              ) : result && result.kind === kind ? (
                <>
                  <ol className="triple">
                    {result.answers.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ol>
                  <p className="dlg-cite">
                    <span className={result.distinct === 1 ? 'pill plan' : 'pill need'}>
                      {result.distinct === 1 ? '세 답이 모두 같음' : `서로 다른 답 ${result.distinct}개`}
                    </span>
                    <span className="chip">다이얼 {result.temperature.toFixed(1)}</span>
                    <span className="chip">{result.engine === 'gemini' ? `${modelName(result.model)}가 세 번 답함 · 같은지는 코드가 비교` : '대본으로 답함'}</span>
                  </p>
                  {result.engine === 'gemini' ? (
                    <p className="model-note muted">
                      이 방만 다이얼(temperature)을 받는 모델이 답해요. 다른 방의 Gemini 3.5 Flash-Lite는 다이얼 값을 무시하거든요.
                    </p>
                  ) : (
                    !usingMock && <p className="model-note muted">지금은 실제 모델이 붐벼서 미리 적어 둔 대본이 답했어요. 조금 뒤에 물으면 실제 모델이 답할 수 있어요.</p>
                  )}
                </>
              ) : (
                <p className="muted">아직 묻지 않았어요. 다이얼을 정하고 아래 단추를 누르세요.</p>
              )}
            </div>
            <div className="choices">
              <button type="button" className="act" disabled={busy || solved} onClick={() => void ask()}>
                세 번 묻기
              </button>
              {!usingMock && <p className="privacy-note">다이얼 값과 답은 분석에 쓰여요.</p>}
            </div>

            <div className="locks">
              <div className={recordOpen ? 'lock open' : 'lock'}>
                <b>기록 자물쇠</b>
                <span className="muted">작품 '새벽 등대'의 보존 온도</span>
                <div className="lock-row">
                  <input inputMode="numeric" maxLength={3} value={value} onChange={(e) => setValue(e.target.value)} placeholder="숫자" aria-label="보존 온도" disabled={recordOpen} />
                  <span>도</span>
                  <button className="btn" type="button" disabled={busy || recordOpen || value.trim() === ''} onClick={() => void tryRecord()}>
                    {recordOpen ? '열림' : '넣어 보기'}
                  </button>
                </div>
              </div>
              <div className={titleOpen ? 'lock open' : 'lock'}>
                <b>창작 자물쇠</b>
                <span className="muted">"빛"이 들어간 서로 다른 제목 세 개</span>
                <div className="lock-row">
                  <span className="lock-titles">{lastTitle ? lastTitle.answers.join(' · ') : '아직 지은 제목 없음'}</span>
                  <button className="btn" type="button" disabled={busy || titleOpen || !lastTitle} onClick={hangTitles}>
                    {titleOpen ? '열림' : '이 세 개 걸기'}
                  </button>
                </div>
              </div>
              <div className={good ? 'verdict good' : 'verdict bad'} role="status">
                {feedback}
              </div>
            </div>

            <Coach className="in-room" text={coach} hints={HINTS} opened={hints} onOpen={() => setHints((h) => Math.min(h + 1, HINTS.length))} done={solved} stuck={stuck} />
          </div>
        </div>

        <aside className="side">
          {/* 넓은 화면에서는 다음 수 안내를 스크롤을 따라오는 오른쪽 칸 맨 위에 둔다 */}
          <div className="side-coach">
            {/* 방금 살펴본 곳의 설명도 이 자리에 잠깐 띄운다. 다른 곳을 누르면 표정 설명으로 돌아간다 */}
            <p className={look && !lookFolded ? 'stage-mood note' : 'stage-mood'}>
              {look && !lookFolded ? (
                <>
                  <b>{look.title}</b> {look.text}
                </>
              ) : (
                <>
                  {MOOD_TEXT[mood]}
                  {dread ? `. ${DREAD_LINE[dread]}` : ''}
                </>
              )}
            </p>
            <Coach text={coach} hints={HINTS} opened={hints} onOpen={() => setHints((h) => Math.min(h + 1, HINTS.length))} done={solved} stuck={stuck} />
          </div>
          <div>
            <h3>찾은 기록</h3>
            {found.length === 0 ? (
              <p>아직 없습니다.</p>
            ) : (
              <div className="cards">
                {SPOTS.filter((s) => found.includes(s.id)).map((s) => (
                  <div key={s.id} className={look?.card.label === s.card.label && look.fresh && !lookFolded ? 'record fresh' : 'record'}>
                    <p>
                      <b>{s.card.label}</b>
                      <br />
                      {cardText(s.card.text)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className={folded ? 'side-log folded' : 'side-log'}>
            <h3>
              실험 기록 <span className="mono muted">{log.length}회</span>
              <button type="button" className="fold" aria-expanded={!folded} onClick={() => setFolded((v) => !v)}>
                {folded ? '펼치기' : '접기'}
              </button>
            </h3>
            <p className="desc">다이얼을 바꿔 가며 물은 결과입니다. 서로 다른 답이 몇 개였는지 비교해 보세요.</p>
            {log.length > 0 && (
              <table className="fit log-table">
                <thead>
                  <tr>
                    <th>질문</th>
                    <th>다이얼</th>
                    <th>다른 답</th>
                  </tr>
                </thead>
                <tbody>
                  {log.map((l, i) => (
                    <tr key={i}>
                      <td>{l.kind === 'record' ? '보존 온도' : '제목'}</td>
                      <td className="mono">{l.t.toFixed(1)}</td>
                      <td className="mono">{l.distinct} / 3</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
