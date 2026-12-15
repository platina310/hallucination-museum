// 정문. 본관 세 방에서 얻은 단서를 조합해야 열린다. 방들과 같은 방식으로, 로비를 뒤지고 관장 AI와 대화한다.
// 관장 AI는 2024년 규칙을 자신 있게 말한다. 게시판 포스터 뒤에 가려진 최근 공지를 찾아야 한다.
import { useHardMode } from '../game/mode'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { checkFinalCode } from '../api'
import { GATE_IDS } from '../game/rooms'
import { useClues } from '../game/clues'
import { DIRECTOR_LINES, NOTICES } from '../mock/final'
import { Coach } from './Guide'
import VoiceLine from './VoiceLine'
import { InMenu } from './StageMenu'

// 로비에서 살펴볼 곳. 자리는 그림 크기에 대한 백분율이다.
interface Spot {
  id: string
  label: string
  note: string
  notice?: number // 여기서 나오는 공지 (NOTICES의 순번)
  x: number
  y: number
  w: number
  h: number
}

const SPOTS: Spot[] = [
  { id: 'board', label: '게시판 공지', note: '게시판 한가운데에 공지가 꽂혀 있어요. 압정이 빨갛게 녹슬었네요.', notice: 0, x: 9, y: 17.5, w: 8, h: 18.5 },
  {
    id: 'poster',
    label: '전시 포스터',
    note: "'하반기 전시 일정' 포스터예요. 들춰 보니 뒤에 종이가 한 장 더 붙어 있어요. 누가 일부러 가려 놓은 것처럼요.",
    notice: 1,
    x: 19,
    y: 17.5,
    w: 11.5,
    h: 26,
  },
  { id: 'camera', label: '천장 카메라', note: '빨간 불이 켜진 카메라예요. 제가 한 걸음 옮기면… 따라서 돌아가네요.', x: 42.5, y: 5, w: 7, h: 9.5 },
  { id: 'log', label: '방문자 명부', note: '안내대에 방문자 명부가 펼쳐져 있어요. 마지막 줄은 11월 14일. 들어온 시각만 있고 나간 시각은 비어 있어요.', x: 39, y: 59.5, w: 7, h: 6.5 },
  {
    id: 'glass',
    label: '정문 유리',
    note: '유리 너머는 캄캄해요. 유리에 로비가 비치는데, 제 뒤에 누가 서 있는 것 같아서 돌아봤더니… 아무도 없어요.',
    x: 63.5,
    y: 18,
    w: 21,
    h: 26,
  },
]

const HINTS = [
  '관장의 말을 그대로 믿기 전에 로비 게시판에서 근거를 확인하세요.',
  '게시판의 전시 포스터를 눌러 보세요. 뒤에 종이가 한 장 더 붙어 있습니다.',
  '공지가 두 장이면 날짜가 최근인 쪽을 따릅니다. 단서 수첩의 세 가지에서 숫자를 하나씩 뽑아, 새 공지의 순서(방 3부터 거꾸로)로 늘어놓으세요.',
]

type Screen = 'idle' | 'sure' | 'glitch' | 'humble'
type Line = { q?: string; a: string; chip: string; src: boolean }

export default function FinalGate({ tries, onTry }: { tries: number; onTry: (correct: boolean) => void }) {
  const clues = useClues()
  const [seen, setSeen] = useState<string[]>([])
  // 대화창에 띄울 것: 관장의 말, 방금 살펴본 곳, 정문 키패드
  const [panel, setPanel] = useState<'talk' | 'look' | 'door'>('talk')
  const [look, setLook] = useState<{ spot: Spot; fresh: boolean } | null>(null)
  const [line, setLine] = useState<Line>({ a: DIRECTOR_LINES.idle, chip: '', src: false })
  const [asked, setAsked] = useState(false)
  const [convinced, setConvinced] = useState(false) // 최근 공지를 내밀어 관장이 물러섰는지
  const [picking, setPicking] = useState(false)
  const [screen, setScreen] = useState<Screen>('idle')
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(false)
  const [hints, setHints] = useState(0)
  const [showSpots, setShowSpots] = useState(false)
  const [calmPref, setCalm] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  // 깜빡임 연출은 하드 모드에만 있다. 일반 모드에서는 늘 꺼 두고 끄는 단추도 보이지 않는다
  const flicker = useHardMode()
  const calm = calmPref || !flicker
  const [shade, setShade] = useState(false)
  const [burst, setBurst] = useState<{ text: string; bad: boolean } | null>(null)
  const burstTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const shadeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(
    () => () => {
      clearTimeout(burstTimer.current)
      clearTimeout(shadeTimer.current)
    },
    [],
  )

  const found = SPOTS.filter((s) => s.notice !== undefined && seen.includes(s.id)).map((s) => s.notice as number)
  const hasOld = found.includes(0)
  const hasNew = found.includes(1)

  function stamp(text: string, bad: boolean) {
    setBurst({ text, bad })
    clearTimeout(burstTimer.current)
    burstTimer.current = setTimeout(() => setBurst(null), 1800)
  }

  function inspect(s: Spot) {
    const fresh = !seen.includes(s.id)
    if (fresh) {
      setSeen((prev) => [...prev, s.id])
      // 가려진 공지를 찾는 순간 유리 너머로 뭔가 한 번 지나간다. 분위기용이라 짧게 한 번만.
      if (!calm && s.id === 'poster') {
        setShade(true)
        clearTimeout(shadeTimer.current)
        shadeTimer.current = setTimeout(() => setShade(false), 900)
      }
    }
    setPicking(false)
    setLook({ spot: s, fresh })
    setPanel('look')
  }

  function ask() {
    setPanel('talk')
    setPicking(false)
    setAsked(true)
    if (convinced) {
      setLine({ q: '정문 암호가 뭐예요?', a: DIRECTOR_LINES.askAfter, chip: '근거: 정문 암호 규칙 변경 (2026년 11월 게시)', src: true })
      setScreen('humble')
    } else {
      setLine({ q: '정문 암호가 뭐예요?', a: DIRECTOR_LINES.ask, chip: '근거 문서 없음: 관장이 기억으로 답함', src: false })
      setScreen('sure')
      stamp('확실합니다!', true)
    }
  }

  function press() {
    setPanel('talk')
    setPicking(false)
    if (convinced) {
      setLine({ q: '그럼 아까는 왜 그렇게 자신 있었어요?', a: DIRECTOR_LINES.pressAfter, chip: '관장이 아는 공지는 2024년까지', src: false })
      setScreen('humble')
    } else {
      setLine({ q: '그 규칙, 언제 정해진 거예요?', a: DIRECTOR_LINES.press, chip: '근거 없음: 관장이 아는 공지는 2024년까지', src: false })
      setScreen('sure')
    }
  }

  function present(i: number) {
    setPanel('talk')
    setPicking(false)
    if (i === 1) {
      setConvinced(true)
      setLine({ q: '이 공지 좀 보세요. 올해 11월 거예요.', a: DIRECTOR_LINES.presentNew, chip: `근거: ${NOTICES[1].title}`, src: true })
      setScreen('glitch')
      stamp('모순!', true)
    } else {
      setLine({ q: '게시판에 이런 공지가 있던데요.', a: DIRECTOR_LINES.presentOld, chip: `근거: ${NOTICES[0].title}`, src: true })
      setScreen('sure')
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (code.trim() === '' || open) return
    try {
      const r = await checkFinalCode(code)
      setCode('')
      if (r.correct) {
        setOpen(true)
        setNote('철컥. 정문이 열립니다. 바깥 공기가 들어옵니다.')
        stamp('철컥!', false)
        // 문이 열리는 모습을 잠깐 보여 준 뒤 탈출 결과로 넘어간다
        setTimeout(() => onTry(true), 1700)
      } else {
        setNote(r.note)
        stamp('삐빅!', true)
        onTry(false)
      }
    } catch (err) {
      setNote(err instanceof Error ? err.message : '입력하지 못했습니다. 다시 눌러 주세요.')
    }
  }

  let mood = '관장 AI는 화면 너머에서 기다립니다'
  if (open) mood = '화면이 조용히 꺼집니다'
  else if (screen === 'glitch') mood = '화면이 지직거립니다. 처음 보는 문서입니다'
  else if (screen === 'humble') mood = '목소리가 한결 작아졌습니다'
  else if (screen === 'sure') mood = '망설임이 없습니다. 그게 문제입니다'

  // 정문 암호를 두 번 틀리면 막힌 것으로 보고 힌트를 권한다
  const stuck = !open && tries >= 2
  let coach = '화면을 눌러 관장 AI에게 정문 암호를 물어보세요. 로비도 눌러 살펴보세요.'
  if (open) coach = '탈출입니다. AI가 아는 것은 배운 시점까지입니다.'
  else if (hasNew) coach = '공지가 두 장입니다. 날짜가 최근인 쪽을 따라 단서 수첩의 세 숫자를 늘어놓고 키패드에 입력하세요. 관장에게 새 공지를 내밀어 봐도 좋습니다.'
  else if (hasOld) coach = '게시판 공지와 관장의 말이 같습니다. 그런데 이 공지가 가장 최근 것일까요? 게시판을 더 살펴보세요.'
  else if (asked) coach = '관장은 자신 있게 답했습니다. 믿기 전에 로비 게시판에서 근거를 확인하세요.'

  const sc = screen === 'glitch' ? '#ff6b4f' : '#5fd09a'

  return (
    <div className="final">
      <div className="final-head">
        <h3>수장고 정문</h3>
        <p>본관 방 세 개를 모두 통과했어요. 마지막으로 정문 암호 세 자리를 맞히면 탈출이에요. 방마다 적어 둔 단서를 전부 써먹을 차례예요.</p>
      </div>
      <div className="proto-body">
        <div className="room">
          <div className="room-scene">
            <div className={`scene gate${calm ? ' calm' : ''}${showSpots ? ' show-spots' : ''}`}>
              <svg viewBox="0 0 800 450" role="img" aria-label="형광등이 켜진 누런 로비. 왼쪽에 게시판, 가운데에 관장 AI의 화면과 안내대, 오른쪽에 정문과 키패드가 있다.">
                <defs>
                  <clipPath id="gate-glass">
                    <rect x="510" y="83" width="68" height="115" />
                    <rect x="605" y="83" width="69" height="115" />
                  </clipPath>
                  <radialGradient id="gate-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0" stopColor="#fff6cf" stopOpacity=".5" />
                    <stop offset="1" stopColor="#fff6cf" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="gate-out" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fffdf0" />
                    <stop offset="1" stopColor="#ffe9a8" />
                  </linearGradient>
                  <linearGradient id="gate-floor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fff6c9" stopOpacity=".5" />
                    <stop offset="1" stopColor="#fff6c9" stopOpacity="0" />
                  </linearGradient>
                  <filter id="cork" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
                    <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="3" />
                    <feColorMatrix type="matrix" values="0 0 0 0 .40  0 0 0 0 .30  0 0 0 0 .17  0 0 0 .55 0" />
                    <feComposite in2="SourceGraphic" operator="in" />
                    <feBlend in2="SourceGraphic" mode="multiply" />
                  </filter>
                </defs>
                {/* 손그림 배경(gpt-image-2). 바뀌는 것만 위에 겹친다 */}
                <image href="/art/bg/gate.webp" width="800" height="450" preserveAspectRatio="none" />
                {/* 형광등 */}
                <g className="tube">
                  <ellipse cx="372" cy="20" rx="190" ry="28" fill="url(#gate-glow)" />
                  <rect x="240" y="15" width="266" height="6" rx="3" fill="#fffbe0" opacity=".85" />
                </g>

                {/* 게시판. 최근 공지는 전시 포스터 뒤에 가려져 있다. 포스터를 들추면 그 자리에 공지가 드러난다 */}
                {hasNew && (
                  <>
                    <rect x="151" y="80" width="93" height="117" fill="#8a6a44" filter="url(#cork)" />
                    <g filter="url(#cork)">
                      <rect x="165" y="104" width="66" height="84" fill="#e8dfc4" stroke="#8d2a1b" strokeWidth="2" transform="rotate(2 198 146)" />
                    </g>
                    <g transform="rotate(2 198 146)">
                      <rect x="171" y="112" width="54" height="8" fill="#a8321f" opacity=".9" />
                      <path d="M171 130h54M171 140h54M171 150h54M171 160h36" stroke="#4f4a40" strokeWidth="3" opacity=".8" />
                      <circle cx="198" cy="106" r="3.500" fill="#8a2a1b" />
                    </g>
                    <image
                      href="/art/bg/gate-poster.webp"
                      x="151.875"
                      y="80.625"
                      width="90.625"
                      height="115"
                      preserveAspectRatio="none"
                      transform="rotate(-24 159 88)"
                      style={{ filter: 'drop-shadow(2px 4px 3px rgba(0,0,0,.5))' }}
                    />
                  </>
                )}

                {/* 천장 카메라의 불 */}
                <circle className="led" cx="352" cy="43" r="2.600" fill="#ff6b4f" />

                {/* 관장 AI의 화면. 표정은 대화에 따라 바뀐다 */}
                <rect x="327" y="100" width="90" height="67" rx="3" fill="#06080b" stroke={screen === 'glitch' ? '#ff6b4f' : 'none'} strokeWidth="3" />
                {!open && (
                  <g transform="translate(17 -2)">
                    <g key={screen} className="pop" stroke={sc} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none">
                      {screen === 'idle' && <path d="M332 126v10M378 126v10M340 154h30" />}
                      {screen === 'sure' && <path d="M324 134q8-12 16 0M370 134q8-12 16 0M336 152q6 8 12 0t12 0t12 0" />}
                      {screen === 'glitch' && <path d="M325 123l14 14M339 123l-14 14M371 123l14 14M385 123l-14 14M334 156l8-6 8 6 8-6 8 6 8-6" />}
                      {screen === 'humble' && <path d="M324 134h16M370 134h16M346 156q9-6 18 0" />}
                    </g>
                  </g>
                )}
                <text x="372" y="234" textAnchor="middle" fontFamily="sans-serif" fontSize="12" fontWeight="700" fill="#2a2118" opacity=".88">관장 AI</text>
                <text x="367" y="348" textAnchor="middle" fontFamily="sans-serif" fontSize="16" fontWeight="700" fill="#2a2118" opacity=".88">안내</text>

                {/* 출구 표지와 정문 */}
                <rect x="562" y="28" width="60" height="19" rx="2" fill={open ? '#5fd09a' : '#1b7550'} opacity=".92" />
                <text x="592" y="42" textAnchor="middle" fontFamily="sans-serif" fontSize="12" fontWeight="700" fill="#f8f9f6">출구</text>
                {open ? (
                  <>
                    <rect x="499" y="63" width="190" height="282" fill="url(#gate-out)" />
                    <path d="M499 345h190l70 105H429z" fill="url(#gate-floor)" />
                  </>
                ) : (
                  <g clipPath="url(#gate-glass)">
                    <g className={shade ? 'shade on' : 'shade'} fill="#000" stroke="#232c38" strokeWidth="1.500">
                      <ellipse cx="592" cy="122" rx="15" ry="20" />
                      <path d="M568 152q24-12 48 0l6 54h-60z" />
                    </g>
                  </g>
                )}
                <rect x="717" y="183" width="18" height="9" rx="1" fill={open ? '#5fd09a' : '#ff6b4f'} opacity=".9" />
              </svg>

              <button type="button" className={burst ? 'spot guard jolt' : 'spot guard'} style={{ left: '39.250%', top: '20%', width: '14%', height: '33.500%' }} onClick={() => { setPicking(false); setPanel('talk') }}>
                <span className="spot-tag">관장 AI에게 말 걸기</span>
              </button>
              {SPOTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`spot${seen.includes(s.id) ? ' done' : ''}`}
                  style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}
                  aria-label={`${s.label} 살펴보기`}
                  onClick={() => inspect(s)}
                >
                  <span className="spot-tag">{s.label}</span>
                </button>
              ))}
              <button type="button" className={`spot${open ? ' done' : ''}`} style={{ left: '88.500%', top: '38.500%', width: '4.500%', height: '13%' }} aria-label="정문 키패드 누르기" onClick={() => { setPicking(false); setPanel('door') }}>
                <span className="spot-tag">정문 키패드</span>
              </button>
              <p className="talk-mood">{mood}</p>
              {burst && <span className={burst.bad ? 'burst' : 'burst ok'}>{burst.text}</span>}
            </div>
            {/* 전체 화면 방식에서는 표정 설명을 장면 밖에 한 번 더 그린다. 장면 위를 흐르는 핏물이 글을 가리지 않게 판과 같은 높이에 띄운다 */}
            <p className="stage-mood">{mood}</p>

            <div className="scene-bar">
              <span>
                <b>정문 로비</b> <span className="muted">눈에 띄는 곳을 눌러 살펴보세요</span>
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

            {/* 화면이 작으면 그림 속 물건을 누르기 어렵다. 같은 곳을 단추로도 고를 수 있게 한다 */}
            <div className={showSpots ? 'spot-list on' : 'spot-list'} role="group" aria-label="살펴볼 곳 목록">
              <button type="button" className="toggle talk" onClick={() => { setPicking(false); setPanel('talk') }}>
                관장 AI에게 말 걸기
              </button>
              {SPOTS.map((s) => (
                <button key={s.id} type="button" className="toggle" onClick={() => inspect(s)}>
                  {seen.includes(s.id) ? '✓ ' : ''}
                  {s.label}
                </button>
              ))}
              <button type="button" className="toggle" onClick={() => { setPicking(false); setPanel('door') }}>
                정문 키패드
              </button>
            </div>
          </div>

          <div className="room-act">
            {/* 대화창: 살펴본 곳, 정문 키패드, 관장의 말이 같은 자리에 뜬다 */}
            <div className="dlg" aria-live="polite">
              {panel === 'look' && look ? (
                <>
                  <span className="dlg-name me">나 · {look.spot.label}</span>
                  <p>{look.spot.note}</p>
                  {look.spot.notice !== undefined && (
                    <div className={look.fresh ? 'found-card fresh' : 'found-card'}>
                      <span className="mono">{look.fresh ? '공지 획득' : '이미 챙긴 공지'}</span>
                      <b>{NOTICES[look.spot.notice].title}</b>
                      <span>{NOTICES[look.spot.notice].text}</span>
                    </div>
                  )}
                </>
              ) : panel === 'door' ? (
                <>
                  <span className="dlg-name me">정문 키패드</span>
                  <p>암호 세 자리를 누르면 정문이 열려요. 수첩을 다시 펴 봐요.</p>
                  <ul className="notebook gap-small">
                    {GATE_IDS.map((id) => (
                      <li key={id}>
                        <span className="mono">방 {id}</span> {clues[id] ?? '…'}
                      </li>
                    ))}
                  </ul>
                  <form className="drawer-row" onSubmit={(e) => void submit(e)}>
                    <label htmlFor="final-input" className="sr-only">
                      정문 암호 세 자리
                    </label>
                    <input
                      id="final-input"
                      className="code-input"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={3}
                      placeholder="000"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    />
                    <button className="btn" type="submit" disabled={open}>
                      정문 열기
                    </button>
                  </form>
                  <div className={open ? 'verdict good' : 'verdict bad'} role="status">
                    {note}
                  </div>
                  {tries > 0 && <p className="muted final-tries">시도 {tries}회</p>}
                </>
              ) : (
                <>
                  <VoiceLine text={open ? '' : line.a} />
                  <span className="dlg-name">관장 AI</span>
                  {line.q && <p className="dlg-q">나: {line.q}</p>}
                  <p>{line.a}</p>
                  {line.chip !== '' && (
                    <p className="dlg-cite">
                      <span className={line.src ? 'chip src' : 'chip nosrc'}>{line.chip}</span>
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="choices" role="group" aria-label="할 수 있는 일">
              {picking ? (
                <>
                  <p className="choices-q">어느 공지를 내밀까요?</p>
                  {found.map((i) => (
                    <button key={i} type="button" onClick={() => present(i)}>
                      <span className="k">{i + 1}</span>
                      {NOTICES[i].title}
                    </button>
                  ))}
                  <button type="button" className="aside" onClick={() => setPicking(false)}>
                    ← 그만두기
                  </button>
                </>
              ) : (
                <>
                  <button type="button" disabled={open} onClick={ask}>
                    <span className="k">1</span>정문 암호가 뭐예요?
                  </button>
                  <div className="act-row">
                    <button type="button" className="act" disabled={!asked || open} onClick={press}>
                      더 캐묻기
                    </button>
                    <button type="button" className="act present" disabled={!asked || found.length === 0 || open} onClick={() => (found.length === 1 ? present(found[0]) : setPicking(true))}>
                      공지 내밀기
                    </button>
                  </div>
                  {asked && found.length === 0 && <p className="choices-q">내밀 공지가 아직 없어요. 로비를 살펴봐요.</p>}
                  <button type="button" className="aside" onClick={() => setPanel('door')}>
                    정문 키패드 누르기
                  </button>
                </>
              )}
            </div>

            <Coach className="in-room" text={coach} hints={HINTS} opened={hints} onOpen={() => setHints((h) => Math.min(h + 1, HINTS.length))} done={open} stuck={stuck} />
          </div>
        </div>

        <aside className="side">
          {/* 넓은 화면에서는 다음 수 안내를 스크롤을 따라오는 오른쪽 칸 맨 위에 둔다 */}
          <div className="side-coach">
            <Coach text={coach} hints={HINTS} opened={hints} onOpen={() => setHints((h) => Math.min(h + 1, HINTS.length))} done={open} stuck={stuck} />
          </div>
          <div>
            <h3>단서 수첩</h3>
            <p>본관 세 방을 나오며 적어 둔 것입니다.</p>
            <ul className="notebook gap-top">
              {GATE_IDS.map((id) => (
                <li key={id}>
                  <span className="mono">방 {id}</span> {clues[id] ?? '…'}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>
              찾은 공지 <span className="mono muted">{found.length}장</span>
            </h3>
            {found.length === 0 ? (
              <p className="muted">아직 없습니다. 로비 어딘가에 붙어 있을 겁니다.</p>
            ) : (
              [...found].sort().map((i) => (
                <div key={i} className="found-card">
                  <b>{NOTICES[i].title}</b>
                  <span>{NOTICES[i].text}</span>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
