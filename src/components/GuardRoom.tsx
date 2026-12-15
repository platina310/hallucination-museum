// 지시의 방의 경비실. 방을 눌러 뒤져 사건 파일을 찾는다. 스팀 방탈출 게임의 방 수색 화면을 본떴다.
// 찾은 서류만 도 씨에게 내밀 수 있다. 잠긴 서랍은 방 안의 다른 서류를 읽어야 열린다.
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { CaseFile } from '../types'
import { checkDrawer } from '../api'
import { DRAWER_FILE, ROOM_FILES } from '../mock/level1'
import { Figure } from './Portrait'
import type { Dread, Face } from './Portrait'
import { InMenu } from './StageMenu'

// 방 안의 살펴볼 곳. 자리는 그림 크기에 대한 백분율이다.
interface Spot {
  id: string
  label: string
  file?: string // 여기서 나오는 사건 파일
  note: string // 살펴봤을 때 나오는 말
  x: number
  y: number
  w: number
  h: number
}

const SPOTS: Spot[] = [
  { id: 'board', label: '게시판', file: 'F4', note: '게시판에 진술 요지가 꽂혀 있어요.', x: 5, y: 12.5, w: 20, h: 27.5 },
  { id: 'clip', label: 'CCTV 옆 점검표', file: 'F3', note: '모니터 옆에 점검표가 걸려 있어요. 화면 하나는 꺼져 있네요.', x: 54.5, y: 12.5, w: 8.5, h: 23 },
  { id: 'reader', label: '카드 리더기', file: 'F2', note: '리더기에서 출입기록이 한 장 삐져나와 있어요.', x: 73, y: 35.5, w: 6, h: 19 },
  { id: 'log', label: '책상 위 일지', file: 'F1', note: '펼쳐진 근무일지예요.', x: 40, y: 50, w: 15.5, h: 9 },
  { id: 'cup', label: '컵라면', note: '컵라면 용기. 국물이 아직 따뜻해요. 누가 방금까지 먹은 걸까요.', x: 59.5, y: 46.5, w: 6.5, h: 11 },
  { id: 'window', label: '문에 난 창', note: '복도는 캄캄해요. …방금 뭔가 지나간 것 같은데, 기분 탓이겠죠.', x: 85.25, y: 16, w: 8, h: 17 },
]
const DRAWER = { x: 56, y: 71.5, w: 16.5, h: 14.5 }

export default function GuardRoom({
  files,
  found,
  drawerOpen,
  face,
  dread,
  calm,
  onCalm,
  flicker,
  onFind,
  onDrawerOpen,
  onTalk,
}: {
  files: Record<string, CaseFile>
  found: string[]
  drawerOpen: boolean
  face: Face
  dread: Dread // 하드 모드에서 모순을 잡을 때마다 도 씨가 변하는 정도
  calm: boolean // 깜빡임과 그림자 끄기. 심문 화면과 같이 쓴다
  onCalm: (v: boolean) => void
  /** 깜빡임 연출이 있는 모드(하드)인지. 없으면 끄는 단추를 감춘다 */
  flicker: boolean
  onFind: (fileId: string) => void
  onDrawerOpen: () => void
  onTalk: () => void
}) {
  const [look, setLook] = useState<{ title: string; text: string; file?: CaseFile; fresh?: boolean } | null>(null)
  const [showSpots, setShowSpots] = useState(false)
  const [atDrawer, setAtDrawer] = useState(false)
  const [code, setCode] = useState('')
  const [wrong, setWrong] = useState('')
  const [checking, setChecking] = useState(false)
  const [shade, setShade] = useState(false) // 창밖을 스치는 그림자
  const shadeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(shadeTimer.current), [])

  // 단서를 찾을 때 가끔 창밖으로 뭔가 지나간다. 무섭게 하려는 게 아니라 분위기용이라 짧게 한 번씩만.
  function maybeShade(count: number) {
    if (calm || (count !== 2 && count !== 4)) return
    setShade(true)
    clearTimeout(shadeTimer.current)
    shadeTimer.current = setTimeout(() => setShade(false), 900)
  }

  function inspect(s: Spot) {
    setAtDrawer(false)
    const file = s.file ? files[s.file] : undefined
    const fresh = file !== undefined && !found.includes(file.id)
    if (file && fresh) {
      onFind(file.id)
      maybeShade(found.length + 1)
    }
    setLook({ title: s.label, text: s.note, file, fresh })
  }

  function openDrawerPanel() {
    setLook(null)
    setWrong('')
    setAtDrawer(true)
  }

  async function tryDrawer(e: FormEvent) {
    e.preventDefault()
    if (code.length < 4 || checking) return
    setChecking(true)
    let correct = false
    try {
      correct = (await checkDrawer(code)).correct
    } catch {
      setChecking(false)
      setWrong('서랍이 뻑뻑해요. 잠시 뒤 다시 눌러 보세요.')
      return
    }
    setChecking(false)
    if (correct) {
      onDrawerOpen()
      onFind(DRAWER_FILE)
      maybeShade(found.length + 1)
      setAtDrawer(false)
      setLook({ title: '잠겨 있던 서랍', text: '딸깍. 서랍이 열렸어요. 안에 대장이 한 권 들어 있어요.', file: files[DRAWER_FILE], fresh: true })
    } else {
      setWrong(found.includes('F3') ? '안 열려요. 점검표에 적힌 시각을 네 자리로 다시 확인해 보세요.' : '안 열려요. 카메라가 언제 꺼졌는지 적힌 서류가 이 방 어딘가에 있을 거예요.')
    }
    setCode('')
  }

  const foundFiles = ROOM_FILES.filter((id) => found.includes(id)).map((id) => files[id])

  return (
    <div className="scene-wrap">
      <div className="room-scene">
        <div className={`scene${calm ? ' calm' : ''}${showSpots ? ' show-spots' : ''}${dread ? ` dread-${dread}` : ''}`}>
          <svg viewBox="0 0 800 450" role="img" aria-label="형광등이 켜진 누런 경비실. 왼쪽에 게시판, 가운데에 CCTV 모니터와 책상, 오른쪽에 문과 카드 리더기가 있다.">
            {/* 손그림 배경(gpt-image-2). 바뀌는 것만 위에 겹친다 */}
            <image href="/art/bg/guard.webp" width="800" height="450" preserveAspectRatio="none" />
            <defs>
              <clipPath id="guard-window">
                <rect x="685" y="74" width="60" height="74" />
              </clipPath>
              <radialGradient id="guard-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#fff6cf" stopOpacity=".55" />
                <stop offset="1" stopColor="#fff6cf" stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* 형광등. 깜빡일 때 빛이 같이 죽는다 */}
            <g className="tube">
              <ellipse cx="392" cy="24" rx="190" ry="26" fill="url(#guard-glow)" />
              <rect x="253" y="18" width="278" height="6" rx="3" fill="#fffbe0" opacity=".85" />
            </g>
            {/* 꺼진 CCTV 화면 */}
            <text x="299" y="151" textAnchor="middle" fontFamily="sans-serif" fontSize="11" fontWeight="700" fill="#ff6b4f" opacity=".85">신호 없음</text>
            {/* 문 창 너머를 스치는 그림자 */}
            <g clipPath="url(#guard-window)">
              <g className={shade ? 'shade on' : 'shade'} fill="#000">
                <ellipse cx="715" cy="104" rx="11" ry="15" />
                <path d="M699 126q16-9 32 0l4 32h-40z" />
              </g>
            </g>
            {/* 서랍이 열리면 그 부분만 열린 그림으로 바꾼다 */}
            {drawerOpen && <image href="/art/bg/guard-drawer.webp" x="435" y="305" width="170" height="100" preserveAspectRatio="none" />}
          </svg>

          {/* 도 씨는 책상 뒤에 서 있다. 얼굴이 잘 보이게 크게 세우되 처음 키운 크기의 0.9배로 조금 줄이고, 책상 뒤 가장자리(56%) 아래는 잘라 책상에 가려진 것처럼 보인다. 누르면 말을 건다 */}
          <button type="button" className="spot guard behind" style={{ left: '15%', top: '9%', width: '28%', height: '47%', ['--fig-h' as string]: '110%' }} onClick={onTalk}>
            <Figure who="do" face={face} dread={dread} />
            <span className="spot-tag">도 씨에게 말 걸기</span>
          </button>
          {SPOTS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`spot${s.file && found.includes(s.file) ? ' done' : ''}`}
              style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}
              aria-label={`${s.label} 살펴보기`}
              onClick={() => inspect(s)}
            >
              <span className="spot-tag">{s.label}</span>
            </button>
          ))}
          <button
            type="button"
            className={`spot${drawerOpen ? ' done' : ''}`}
            style={{ left: `${DRAWER.x}%`, top: `${DRAWER.y}%`, width: `${DRAWER.w}%`, height: `${DRAWER.h}%` }}
            aria-label={drawerOpen ? '열린 서랍 살펴보기' : '잠긴 서랍 살펴보기'}
            onClick={() => (drawerOpen ? setLook({ title: '열린 서랍', text: '대장을 꺼낸 빈 서랍이에요.', file: files[DRAWER_FILE] }) : openDrawerPanel())}
          >
            <span className="spot-tag">{drawerOpen ? '열린 서랍' : '잠긴 서랍'}</span>
          </button>
        </div>

        <div className="scene-bar">
          <span>
            <b>경비실</b> <span className="muted">눈에 띄는 곳을 눌러 살펴보세요</span>
          </span>
          <InMenu>
          <span className="scene-ctl">
            <button type="button" className="toggle" aria-pressed={showSpots} onClick={() => setShowSpots((v) => !v)}>
              살펴볼 곳 표시
            </button>
            {flicker && (
              <button type="button" className="toggle" aria-pressed={calm} onClick={() => onCalm(!calm)}>
                깜빡임 끄기
              </button>
            )}
          </span>
          </InMenu>
        </div>

        {/* 화면이 작으면 그림 속 물건을 누르기 어렵다. 같은 곳을 단추로도 고를 수 있게 한다 */}
        <div className={showSpots ? 'spot-list on' : 'spot-list'} role="group" aria-label="살펴볼 곳 목록">
          <button type="button" className="toggle talk" onClick={onTalk}>
            도 씨에게 말 걸기
          </button>
          {SPOTS.map((s) => (
            <button key={s.id} type="button" className="toggle" onClick={() => inspect(s)}>
              {s.file && found.includes(s.file) ? '✓ ' : ''}
              {s.label}
            </button>
          ))}
          <button type="button" className="toggle" onClick={() => (drawerOpen ? setLook({ title: '열린 서랍', text: '대장을 꺼낸 빈 서랍이에요.', file: files[DRAWER_FILE] }) : openDrawerPanel())}>
            {drawerOpen ? '✓ 열린 서랍' : '잠긴 서랍'}
          </button>
        </div>
      </div>

      <div className="room-act">
        <div className="scene-look" role="status">
          {/* 전체 화면 방식의 작은 화면에서는 이 칸이 장면 위에 뜨므로 닫는 단추를 둔다(다른 배치에서는 숨김) */}
          {(atDrawer || look) && (
            <button
              type="button"
              className="toggle look-close"
              onClick={() => {
                setAtDrawer(false)
                setLook(null)
              }}
            >
              닫기 ✕
            </button>
          )}
          {atDrawer ? (
            <form className="drawer" onSubmit={(e) => void tryDrawer(e)}>
              <p>
                <b>잠긴 서랍</b> 노란 쪽지가 붙어 있어요. <mark>"비밀번호는 카메라가 꺼진 시각. 네 자리."</mark>
              </p>
              <div className="drawer-row">
                <label htmlFor="drawer-code" className="sr-only">
                  서랍 비밀번호 네 자리
                </label>
                <input
                  id="drawer-code"
                  className="code-input"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  placeholder="0000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
                <button className="btn" type="submit" disabled={code.length < 4 || checking}>
                  열어 보기
                </button>
              </div>
              {wrong !== '' && <p className="drawer-wrong">{wrong}</p>}
            </form>
          ) : look ? (
            <>
              <p>
                <b>{look.title}</b> {look.text}
              </p>
              {look.file && (
                <div className={look.fresh ? 'found-card fresh' : 'found-card'}>
                  <span className="mono">{look.fresh ? '단서 획득' : '이미 챙긴 단서'}</span>
                  <b>{look.file.label}</b>
                  <span>{look.file.text}</span>
                </div>
              )}
            </>
          ) : (
            <p className="muted">아직 살펴본 곳이 없어요. 서류가 있을 만한 곳부터 눌러 보세요.</p>
          )}
        </div>

        <div className="bag">
          <span className="shelf-label">
            단서 가방 <span className="muted">{foundFiles.length} / {ROOM_FILES.length}</span>
          </span>
          <div className="bag-items">
            {foundFiles.length === 0 && <span className="muted">비어 있어요</span>}
            {foundFiles.map((f) => (
              <button key={f.id} type="button" className="toggle" onClick={() => { setAtDrawer(false); setLook({ title: '단서 가방', text: '챙겨 둔 서류를 다시 읽어요.', file: f }) }}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
