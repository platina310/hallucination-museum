// 방탈출 전체 흐름: 수장고 지도 → 입장 전 퀴즈 → 방 → 탈출 후 퀴즈 → 지도 → 정문 자물쇠
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ensureClues, track, usingMock } from '../api'
import { GAME_URL } from '../content/shared'
import { ANNEX_IDS, GATE_IDS, ROOMS } from '../game/rooms'
import type { RoomInfo } from '../game/rooms'
import { starsOf, starText, useProgress } from '../game/progress'
import type { Progress, RoomStats } from '../game/progress'
import { useClues } from '../game/clues'
import { Quiz } from './Guide'
import FinalGate from './FinalGate'
import Room1CrossExam from './Room1CrossExam'
import Room2Inspection from './Room2Inspection'
import Room3Search from './Room3Search'
import Room4Temperature from './Room4Temperature'
import Room5Gatekeeper from './Room5Gatekeeper'
import Portrait from './Portrait'
import Bgm from './Bgm'
import ClearClip from './ClearClip'
import EndingVideo from './EndingVideo'
import HiddenEnding from './HiddenEnding'
import { endingSeen } from '../game/endingSeen'
import VoiceToggle from './VoiceToggle'
import HardFinale from './HardFinale'
import { useHardMode } from '../game/mode'
import ModeSwitch from './ModeSwitch'
import { setBgmPlace } from '../game/bgmPlayer'
import Presenter from './Presenter'
import { prepareRoom1Demo, room2Demo } from '../game/demoSave'
import ServerPill from './ServerPill'
import Intro from './Intro'
import StageMenu from './StageMenu'
import type { Who } from './Portrait'

// 방을 지키는 AI의 얼굴. 별관의 두 방은 얼굴 대신 글자를 쓴다
const GUARD: Record<number, Who> = { 1: 'do', 2: 'lumi', 3: 'go' }
const GUARD_MARK: Record<number, string> = { 4: '℃', 5: 'AI' }
const INTRO_KEY = 'mukbigwon.intro.seen'

// 이용 흐름 표시줄. 지금 어느 단계에 있는지를 화면 맨 위에서 항상 보여 준다.
type Stage = 'map' | 'pre' | 'room' | 'post' | 'final' | 'result'
const STAGES: { id: Stage; label: string }[] = [
  { id: 'map', label: '수장고 지도' },
  { id: 'pre', label: '입장 전 퀴즈' },
  { id: 'room', label: '방' },
  { id: 'post', label: '배운 것·퀴즈' },
  { id: 'final', label: '정문' },
  { id: 'result', label: '탈출 결과' },
]

function FlowBar({ stage, extra }: { stage: Stage; extra?: ReactNode }) {
  const bar = useRef<HTMLOListElement>(null)
  // 좁은 화면에서는 표시줄이 한 줄이라 옆으로 넘친다. 지금 단계가 가운데 오도록 표시줄만 옆으로 민다
  useEffect(() => {
    const ol = bar.current
    const now = ol?.querySelector<HTMLElement>('li.now')
    if (ol && now && ol.scrollWidth > ol.clientWidth) ol.scrollLeft = now.offsetLeft - (ol.clientWidth - now.offsetWidth) / 2
  }, [stage])
  return (
    <div className="flow-row">
      <ol className="flowbar" aria-label="이용 흐름" ref={bar}>
        {STAGES.map((s) => (
          <li key={s.id} className={s.id === stage ? 'now' : undefined} aria-current={s.id === stage ? 'step' : undefined}>
            {s.label}
          </li>
        ))}
      </ol>
      {/* 전체 화면 방식에서는 '설정' 단추 하나로 접히고, 지도와 세로 화면에서는 예전처럼 늘어선다 */}
      <StageMenu>
        <ServerPill />
        <ModeSwitch />
        <Bgm />
        <VoiceToggle />
        {extra}
      </StageMenu>
    </div>
  )
}

// 전체 화면 방식을 쓰는 방과 그 방의 배경 그림.
// 배경 그림은 입장 전 퀴즈와 통과 화면에 깔고, 방 안에서도 장면 뒤에 깔린다
const STAGE_BG: Record<number, string> = {
  1: '/art/bg/guard.webp',
  2: '/art/bg/gallery.webp',
  3: '/art/bg/archive.webp',
  4: '/art/bg/lab.webp',
  5: '/art/bg/booth.webp',
}
// 방마다 장면의 생김새가 달라 배치가 갈린다(배치는 CSS).
// talk: 지시의 방(뒤지는 화면과 심문 화면이 따로), dock: 그림이 화면을 채우고 판이 그 위에 뜨는 방, split: 눌러 볼 곳이 화면 가득이라 그림과 판을 나누는 방
const STAGE_KIND: Record<number, string> = { 1: 'talk', 2: 'dock', 3: 'split', 4: 'dock', 5: 'dock' }
// 게임 방식: PC와 가로로 눕힌 태블릿에서는 폭 1366의 기준 화면 하나를 만들어 모니터 크기에 맞춰 통째로 늘리거나 줄인다.
// 높이는 화면 비율을 따라 620(납작한 창)에서 800(16:10 근처)까지만 달라지고, 그 범위를 벗어나면 남는 곳이 여백이 된다.
// 가로로 눕힌 폰은 줄이면 글자를 읽을 수 없어 따로 짠 배치를 실제 크기로 쓴다.
const WIDE_QUERY = '(orientation:landscape) and (min-width:1000px) and (min-height:560px)'
const DESIGN_W = 1366
const DESIGN_H_MIN = 620
const DESIGN_H_MAX = 800

function quizCorrect(room: RoomInfo, answers: Record<string, number>): boolean {
  return room.quiz !== undefined && answers[room.id] === room.quiz.answer
}

function Lobby({
  progress,
  onEnter,
  onReset,
  onGate,
}: {
  progress: Progress
  onEnter: (id: number) => void
  onReset: () => void
  onGate: () => void
}) {
  const [copied, setCopied] = useState<'idle' | 'done' | 'manual'>('idle')
  // 방 이름을 누르면 그 방의 설명이 펼쳐진다. 한 번에 한 방만 펼친다
  const [openDoor, setOpenDoor] = useState<number | null>(null)
  // 결과는 탈출에 필요한 본관 세 방 기준. 별관은 탈출 뒤의 추가 방이라 따로 센다
  const playable = ROOMS.filter((r) => r.playable && GATE_IDS.includes(r.id))
  const annexCleared = ANNEX_IDS.filter((id) => progress.cleared.includes(id)).length
  const clearedCount = GATE_IDS.filter((id) => progress.cleared.includes(id)).length
  const allCleared = clearedCount === GATE_IDS.length
  const tries = GATE_IDS.reduce((n, id) => n + (progress.stats[id]?.tries ?? 0), 0) + progress.finalTries
  const hints = GATE_IDS.reduce((n, id) => n + (progress.stats[id]?.hints ?? 0), 0)
  const preRight = playable.filter((r) => quizCorrect(r, progress.pre)).length
  const postRight = playable.filter((r) => quizCorrect(r, progress.post)).length
  const postDone = playable.filter((r) => progress.post[r.id] !== undefined).length

  // 정답을 드러내지 않는 결과 카드
  const shareText = [
    '환각 미술관 · AI 방탈출 탈출 성공',
    ...playable.map((r) => `${r.name} ${starText(starsOf(r.id, progress.stats[r.id]))}`),
    `시도 ${tries}회 · 힌트 ${hints}개`,
    postDone === playable.length ? `퀴즈 ${preRight}/${playable.length} → ${postRight}/${playable.length}` : '',
    annexCleared > 0 ? `별관 ${annexCleared}/${ANNEX_IDS.length}` : '',
    GAME_URL,
  ]
    .filter((l) => l !== '')
    .join('\n')

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareText)
      setCopied('done')
    } catch {
      // 복사가 막힌 환경에서는 글을 보여 주고 직접 복사하게 한다
      setCopied('manual')
    }
  }

  // 지도에 들어선 순간 기준으로 정한다. 영상을 트는 도중에 자리가 바뀌지 않게
  const [endingFirst] = useState(() => progress.escaped && !endingSeen())

  return (
    <div className="lobby">
      {/* 막 탈출해서 아직 엔딩을 보지 않았으면 영상을 맨 위에 둔다(임무 상자 아래에 두면 스크롤해야 보였다) */}
      {endingFirst && <EndingVideo lead />}
      <div className="mission">
        {progress.escaped ? (
          <>
            <p className="mission-goal">
              <b>임무 완료</b> <mark>수장고를 탈출</mark>했습니다.{' '}
              {annexCleared < ANNEX_IDS.length ? `남은 것은 별관 방 ${ANNEX_IDS.length - annexCleared}개입니다.` : '별관까지 모두 통과했습니다.'}
            </p>
          </>
        ) : (
          <>
            <p className="mission-goal">
              <b>임무</b> 방 {GATE_IDS.length}개를 통과하고 정문을 열어 <mark>수장고를 탈출</mark>하세요.
            </p>
            <p className="mission-why">어느 방부터 들어가도 됩니다. 무서운 연출이 싫으면 위에서 일반 모드로 바꾸세요.</p>
            {/* 처음 읽을 글을 줄이려고 이야기와 규칙은 접어 둔다. 방 설명은 아래 방 카드에서 펼친다 */}
            <details className="mission-more">
              <summary>이야기와 규칙 보기</summary>
              <p>
                야간 점검을 나왔다가 수장고 문이 잠겼습니다. 방마다 AI가 문을 지킵니다. 다행히 AI에게는 허점이 있고, 그 허점이 곧 이
                게임에서 배울 내용입니다. 방을 나올 때마다 단서가 하나씩 수첩에 적히고, 정문은 그 세 개를 모두 써야 열립니다.
                탈출하고 나면 잠겨 있던 별관이 열립니다.
              </p>
              <p>
                일반 모드가 기본입니다. 위쪽에서 하드 모드를 켜면 맞힐 때마다 문지기나 방이 조금씩 무섭게 변합니다. 문제와 음악은 두 모드가 같습니다. 방 이름을
                누르면 그 방에서 하는 일이 펼쳐집니다.
              </p>
            </details>
          </>
        )}
        <div className="meter" role="img" aria-label={`방 ${GATE_IDS.length}개 중 ${clearedCount}개 통과${progress.escaped ? ', 정문 통과' : ''}`}>
          {GATE_IDS.map((id) => (
            <span key={id} className={progress.cleared.includes(id) ? 'on' : undefined} />
          ))}
          <span className={progress.escaped ? 'on gate' : 'gate'} />
          <b className="mono">
            방 {clearedCount} / {GATE_IDS.length} · 정문 {progress.escaped ? '열림' : '잠김'}
          </b>
        </div>
      </div>

      {/* 세로로 든 폰과 태블릿에만 보이는 안내. 세로로도 플레이할 수 있다 */}
      <p className="rotate-hint">폰이나 태블릿은 화면을 가로로 돌려서 플레이하면 더 좋아요. 방이 화면 가득 보이고 스크롤이 줄어요. 세로로도 플레이할 수 있어요.</p>
      {/* 정문은 다른 방처럼 따로 들어가는 화면이다. 지도에는 들어가는 문만 둔다 */}
      {allCleared && !progress.escaped && (
        <div className="gate-card">
          <div>
            <h3>수장고 정문</h3>
            <p>본관 방 세 개를 모두 통과했어요. 마지막으로 정문 암호 세 자리를 맞히면 탈출이에요. 방마다 적어 둔 단서를 전부 써먹을 차례예요.</p>
          </div>
          <button className="btn" type="button" onClick={onGate}>
            정문으로 가기
          </button>
        </div>
      )}

      {progress.escaped && !endingFirst && <EndingVideo />}
      {progress.escaped && (
        <div className="escaped" role="status">
          <span className="stamp small" aria-hidden="true">
            탈출
          </span>
          <div>
            <h3>수장고를 빠져나왔습니다</h3>
            <p>
              시도 {tries}회, 힌트 {hints}개를 썼습니다.
              {postDone === playable.length && (
                <>
                  {' '}
                  퀴즈 정답은 입장 전 {preRight}개에서 탈출 후 {postRight}개가 되었습니다 ({playable.length}문제 기준).
                </>
              )}
            </p>
            <ul>
              {playable.map((r) => (
                <li key={r.id}>
                  <b>{r.name}</b> {r.concept}
                </li>
              ))}
              <li>
                <b>정문</b> AI가 아는 것은 학습한 시점까지. 그 뒤에 바뀐 것은 최근 문서로 확인
              </li>
            </ul>
            <p className="annex-open">
              <b>별관이 열렸습니다.</b> 아래 지도에서 온도의 방과 문지기의 방에 들어갈 수 있습니다.
            </p>
            <div className="cta">
              <button className="btn" type="button" onClick={() => void copy()}>
                {copied === 'done' ? '복사했습니다' : '결과 복사해서 자랑하기'}
              </button>
            </div>
            {copied === 'manual' && (
              <textarea className="share-text" readOnly value={shareText} rows={7} aria-label="공유할 결과" onFocus={(e) => e.currentTarget.select()} />
            )}
          </div>
        </div>
      )}

      {/* 숨은 엔딩: 탈출한 뒤 별관 두 방까지 통과하면 열린다 */}
      <HiddenEnding progress={progress} />

      {[GATE_IDS, ANNEX_IDS].map((ids, wing) => (
        <section key={wing} className={wing ? 'wing annex' : 'wing'} aria-label={wing ? '별관' : '본관'}>
          {wing === 1 && (
            <div className="wing-head">
              <h3>별관 {progress.escaped ? '· 열림' : '· 잠김'}</h3>
              <p className="muted">
                {progress.escaped
                  ? '탈출한 사람에게만 열리는 추가 점검. 본관보다 어둡고 춥습니다.'
                  : '정문을 열고 탈출하면 별관 열쇠가 생깁니다.'}
              </p>
            </div>
          )}
      <ol className="doors">
        {ROOMS.filter((r) => ids.includes(r.id)).map((r) => {
          const cleared = progress.cleared.includes(r.id)
          const stars = starsOf(r.id, progress.stats[r.id])
          const locked = wing === 1 && !progress.escaped
          const open = openDoor === r.id
          return (
            <li key={r.id} className={`${cleared ? 'door cleared' : r.playable && !locked ? 'door' : 'door closed'}${open ? ' open' : ''}`}>
              <div className="door-head">
                <span className="mono">방 {r.id}</span>
                {cleared ? (
                  <span className="pill ok" aria-label={`통과, 별 ${stars}개`}>
                    통과 {starText(stars)}
                  </span>
                ) : locked ? (
                  <span className="pill need">잠김</span>
                ) : r.playable ? null : (
                  <span className="pill need">공사 중</span>
                )}
              </div>
              <h3>
                {/* 누르는 자리는 카드 전체로 넓힌다(CSS). 들어가기 단추는 그 위에 있어 따로 눌린다 */}
                <button type="button" className="door-toggle" aria-expanded={open} aria-controls={`door-detail-${r.id}`} onClick={() => setOpenDoor(open ? null : r.id)}>
                  {r.name}
                  <span className="door-more">{open ? '설명 접기' : '설명 보기'}</span>
                </button>
              </h3>
              <p className="door-guard">
                {GUARD[r.id] ? <Portrait who={GUARD[r.id]} face={cleared ? (r.id === 3 ? 'happy' : 'confess') : 'calm'} size="small" /> : <span className="portrait-empty" aria-hidden="true">{GUARD_MARK[r.id] ?? '?'}</span>}
                {r.guard}
              </p>
              <dl className="door-detail" id={`door-detail-${r.id}`} hidden={!open}>
                <dt>하는 일</dt>
                <dd>{r.how}</dd>
                <dt>배우는 것</dt>
                <dd>{r.concept}</dd>
                <dt>수업 연결</dt>
                <dd>{r.week}</dd>
              </dl>
              {locked ? null : r.playable ? (
                <button className={cleared ? 'btn ghost' : 'btn'} type="button" onClick={() => onEnter(r.id)}>
                  {cleared ? (stars < 3 ? '별 3개에 도전' : '다시 들어가기') : '들어가기'}
                </button>
              ) : (
                <p className="muted door-note">문에 "7주차 개장"이라고 적힌 종이가 붙어 있습니다.</p>
              )}
            </li>
          )
        })}
      </ol>
        </section>
      ))}

      {(progress.cleared.length > 0 || Object.keys(progress.pre).length > 0) && (
        <button className="btn ghost small" type="button" onClick={onReset}>
          기록 지우고 처음부터
        </button>
      )}
    </div>
  )
}

// #go=… 로 연 탭의 제목. 번호는 발표 때의 탭 순서 (Presenter의 SCREENS와 같다)
const GO_TITLE: Record<string, string> = {
  scene1: '2 지시의 방 · 환각 미술관',
  3: '3 서가의 방 · 환각 미술관',
  scene2: '4 환각의 방 · 환각 미술관',
  5: '5 문지기의 방 · 환각 미술관',
  4: '온도의 방 · 환각 미술관',
  map: '7 지도·숨은 엔딩 · 환각 미술관',
}

export default function EscapeGame({ demoControls = false }: { demoControls?: boolean }) {
  const { progress, answerPre, answerPost, clearRoom, tryFinal, resetAll } = useProgress()
  const clues = useClues()
  // 예전에 통과해 수첩에 단서가 없는 방은 대본에서 채운다
  useEffect(() => {
    void ensureClues(progress.cleared)
  }, [progress.cleared])
  const [roomId, setRoomId] = useState<number | null>(null)
  // 처음 온 사람에게만 인트로를 먼저 보여 준다. 수장고 지도에서 다시 볼 수 있다.
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return localStorage.getItem(INTRO_KEY) !== '1'
    } catch {
      return true
    }
  })
  function closeIntro() {
    setShowIntro(false)
    try {
      localStorage.setItem(INTRO_KEY, '1')
    } catch {
      // 저장하지 못해도 게임은 계속된다
    }
  }
  const [runKey, setRunKey] = useState(0)
  // 이미 통과한 방에 다시 들어온 판인지. 다시 풀기 전까지는 지난 통과 화면을 띄우지 않는다
  const [replay, setReplay] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)
  const hard = useHardMode()
  // 하드 모드에서 방을 풀면 통과 화면을 띄우기 전에 무서운 장면을 먼저 보여 준다(HardFinale). 그동안 통과 기록을 잠시 들고 있는다
  const [finale, setFinale] = useState<RoomStats | null>(null)

  // 탈출 후 퀴즈에 답하면 퀴즈 상자가 결과 한 줄로 줄어든다. 그만큼 화면이 아래의 방 쪽으로 밀려 결과를 찾아 올라가야 했다.
  // 방금 답했을 때만 결과가 보이는 자리로 화면을 옮긴다. 지난 기록을 다시 볼 때는 옮기지 않는다
  const quizResultRef = useRef<HTMLParagraphElement>(null)
  const quizJustAnswered = useRef(false)
  useEffect(() => {
    if (!quizJustAnswered.current) return
    quizJustAnswered.current = false
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    quizResultRef.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })
  }, [progress.post])

  // 전체 화면 방식(시제품): 브라우저의 전체 화면을 켜고 끈다. 지원하지 않는 브라우저에서는 단추를 내지 않는다
  const [isFull, setIsFull] = useState(false)
  // 정문(마지막 탈출)도 방처럼 따로 들어가는 화면이다
  const [gateOpen, setGateOpen] = useState(false)
  useEffect(() => {
    const on = () => setIsFull(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen().catch(() => {})
  }
  // 전체 화면 단추는 설정 메뉴 안에 둔다. 지원하지 않는 브라우저에서는 내지 않는다
  const fullButton =
    typeof document !== 'undefined' && document.fullscreenEnabled ? (
      <button className="toggle stage-full" type="button" aria-pressed={isFull} onClick={toggleFull}>
        ⛶ 전체 화면 {isFull ? '켜짐' : '꺼짐'}
      </button>
    ) : null

  // 전체 화면 방식의 크기는 화면을 덮는 상자(.stage-probe)의 실제 크기를 재서 정한다. 아이폰 사파리는 주소창과 탭 줄이 보일 때
  // CSS의 vh, dvh가 실제로 보이는 높이보다 크게 나와(가로 화면에서 393 대 283) 판이 화면 밖으로 밀렸기 때문이다.
  // 넓은 화면이면 기준 화면 크기와 배율을, 폰이면 실제 크기를 넘긴다
  const probeRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ w: number; h: number; scale: number | null } | null>(null)
  useLayoutEffect(() => {
    const el = probeRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      const vw = el.clientWidth
      const vh = el.clientHeight
      if (!vw || !vh) return
      if (window.matchMedia(WIDE_QUERY).matches) {
        const h = Math.min(DESIGN_H_MAX, Math.max(DESIGN_H_MIN, Math.round((DESIGN_W * vh) / vw)))
        setBox({ w: DESIGN_W, h, scale: Math.min(vw / DESIGN_W, vh / h) })
      } else setBox({ w: vw, h: vh, scale: null })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [roomId, gateOpen])
  const stageVars = box ? { '--vh': `${box.h}px`, '--vw': `${box.w}px`, ...(box.scale ? { '--scale': String(box.scale) } : {}) } : {}
  const stageFit = box?.scale ? ' fit' : box && box.h < 320 ? ' short' : ''

  // 지도로 돌아오거나 전체 화면 방식이 아닌 방으로 넘어가면 전체 화면도 함께 끈다. 끄는 단추가 그 방 안에만 있기 때문이다
  useEffect(() => {
    if (((roomId === null && !gateOpen) || (roomId !== null && !(roomId in STAGE_BG))) && document.fullscreenElement) void document.exitFullscreen()
  }, [roomId, gateOpen])

  // 방 안에서는 방 제목부터, 지도에서는 이용 흐름 표시줄부터 보이게 한다
  const toTop = () => setTimeout(() => (topRef.current?.querySelector('.room-head') ?? topRef.current)?.scrollIntoView({ block: 'start' }), 0)

  // 발표 준비: 주소 끝의 #go=…로 그 화면을 바로 연다 (Presenter의 발표 준비 줄이 새 탭으로 연다). 이미 통과한 방만 열린다.
  // 탭 여러 개를 구별하도록 탭 제목 앞에 발표 순서 번호를 붙인다
  // 환각의 방을 어디서부터 열지. 발표 준비(#go=scene2)에서만 마지막 작품의 제출 직전에서 연다
  const [r2Start, setR2Start] = useState<{ round: number; rejected: number[] } | null>(null)
  const wentRef = useRef(false)
  useEffect(() => {
    if (wentRef.current) return
    wentRef.current = true
    const m = /^#go=(scene1|scene2|map|[1-5])$/.exec(window.location.hash)
    if (!m) return
    const go = m[1]
    const name = () => window.setTimeout(() => (document.title = GO_TITLE[go] ?? document.title), 0)
    if (go === 'map') {
      name()
      return
    }
    if (go === 'scene1') {
      if (progress.cleared.includes(1)) void prepareRoom1Demo().then((ok) => ok && (enter(1, true), name()))
      return
    }
    if (go === 'scene2') {
      if (progress.cleared.includes(2)) void room2Demo().then((d) => d && (enter(2, false, d), name()))
      return
    }
    const id = Number(go)
    if (!progress.cleared.includes(id)) return
    enter(id)
    name()
    // 처음 열릴 때 한 번만 본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // keepSave: 발표 준비로 저장해 둔 지시의 방 장면을 그대로 연다 (game/demoSave.ts)
  function enter(id: number | null, keepSave = false, r2: { round: number; rejected: number[] } | null = null) {
    setGateOpen(false)
    setR2Start(r2)
    // 이미 통과한 방에 다시 들어가면 새 판으로 시작한다 (별 3개 재도전)
    if (id === 1 && progress.cleared.includes(1) && !keepSave) {
      try {
        localStorage.removeItem('mukbigwon.room1.v3')
      } catch {
        // 지우지 못하면 지난 기록이 보일 뿐이다
      }
    }
    setReplay(id !== null && progress.cleared.includes(id))
    setRoomId(id)
    setRunKey((k) => k + 1)
    toTop()
  }

  const room = ROOMS.find((r) => r.id === roomId)

  // 방에 들어가면 그 방의 곡으로, 지도로 나오면 원래 곡으로 바꾼다. 본관 세 방을 다 통과해 정문이 나타나면 정문의 곡
  const atGate = roomId === null && !showIntro && !progress.escaped && GATE_IDS.every((id) => progress.cleared.includes(id))
  useEffect(() => {
    setBgmPlace(atGate ? 'gate' : roomId)
  }, [roomId, atGate])

  if (!room) {
    const allCleared = GATE_IDS.every((id) => progress.cleared.includes(id))
    // 정문: 다른 방과 같은 전체 화면 방식. 로비 그림은 왼쪽 위에 잘리지 않게 두고, 대화와 키패드는 오른쪽, 단서 수첩은 그림 아래
    if (gateOpen && allCleared && !progress.escaped && !showIntro) {
      return (
        <>
        <div className="stage-probe" ref={probeRef} aria-hidden="true" />
        <div
          className={`escape stage play split rg${stageFit}`}
          style={{ '--stage-bg': 'url(/art/bg/gate.webp)', ...stageVars } as CSSProperties}
          ref={topRef}
        >
          <FlowBar stage="final" extra={fullButton} />
          <div className="room-head">
            <button className="btn ghost small" type="button" onClick={() => enter(null)}>
              ← 수장고 지도
            </button>
            <h3>
              <span className="mono">정문</span> 수장고 정문
            </h3>
          </div>
          <p className="rotate-hint">화면을 가로로 돌려서 플레이하면 더 좋아요. 방이 화면 가득 보이고 스크롤이 줄어요.</p>
          <FinalGate
            tries={progress.finalTries}
            onTry={(correct) => {
              tryFinal(correct)
              if (correct) {
                const done = GATE_IDS.filter((id) => progress.stats[id])
                track({
                  kind: 'escape',
                  room: 0,
                  tries: done.reduce((n, id) => n + progress.stats[id].tries, 0) + progress.finalTries + 1,
                  hints: done.reduce((n, id) => n + progress.stats[id].hints, 0),
                })
                setGateOpen(false)
                toTop()
              }
            }}
          />
        </div>
        </>
      )
    }
    return (
      <div className="escape" ref={topRef}>
        <FlowBar stage={progress.escaped ? 'result' : allCleared ? 'final' : 'map'} />
        {showIntro ? (
          <Intro onDone={closeIntro} />
        ) : (
          <>
            <Lobby
              progress={progress}
              onEnter={enter}
              onGate={() => {
                setGateOpen(true)
                toTop()
              }}
              onReset={() => {
                resetAll()
                setRunKey((k) => k + 1)
              }}
            />
            <div className="lobby-tools">
              <button type="button" className="toggle intro-again" onClick={() => setShowIntro(true)}>
                인트로 다시 보기
              </button>
              <Presenter allCleared={progress.escaped && ROOMS.every((r) => !r.playable || progress.cleared.includes(r.id))} />
            </div>
            {!usingMock && <p className="privacy-note">퀴즈 응답과 통과 기록은 이름 없이 모아 <a href="/stats">분석 페이지</a>의 통계에만 써요.</p>}
          </>
        )}
      </div>
    )
  }

  const quiz = room.quiz
  const cleared = progress.cleared.includes(room.id)
  const preAnswered = quiz === undefined || progress.pre[room.id] !== undefined
  const postAnswered = quiz === undefined || progress.post[room.id] !== undefined
  // 본관: 아직 통과하지 않은 방이 있으면 그 방으로, 다 통과했으면 정문으로 안내한다. 별관: 남은 별관 방으로, 없으면 지도로
  const annex = ANNEX_IDS.includes(room.id)
  const wingIds = annex ? ANNEX_IDS : GATE_IDS
  const nextId = wingIds.find((id) => id !== room.id && !progress.cleared.includes(id))
  const stars = starsOf(room.id, progress.stats[room.id])

  function finish(stats: RoomStats) {
    if (!room) return
    setReplay(false)
    clearRoom(room.id, stats)
    track({ kind: 'clear', room: room.id, tries: stats.tries, hints: stats.hints, stars: starsOf(room.id, stats) })
    toTop()
  }

  function solved(stats: RoomStats) {
    if (!room) return
    if (!hard) {
      finish(stats)
      return
    }
    // 변한 방이 화면에 보이게 장면 쪽으로 옮긴 뒤 연출을 시작한다
    topRef.current?.querySelector('.room-scene')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setFinale(stats)
  }

  // 전체 화면 방식(시제품): 넓은 화면에서는 입장 전 퀴즈, 방, 통과 화면이 모두 창 전체를 채운다.
  // 배경 그림이 화면을 덮고 안내와 선택 단추는 그 위에 반투명 판으로 뜬다(배치는 CSS). 좁은 화면에서는 예전 배치 그대로다
  const stage = room.id in STAGE_BG
  const phase = !preAnswered ? 'pre' : cleared && !replay ? 'post' : 'play'

  return (
    <>
    {stage && <div className="stage-probe" ref={probeRef} aria-hidden="true" />}
    <div
      className={stage ? `escape stage ${phase} ${STAGE_KIND[room.id]} r${room.id}${stageFit}` : 'escape'}
      style={stage ? ({ '--stage-bg': `url(${STAGE_BG[room.id]})`, ...stageVars } as CSSProperties) : undefined}
      ref={topRef}
    >
      <FlowBar stage={!preAnswered ? 'pre' : cleared && !replay ? 'post' : 'room'} extra={stage ? fullButton : null} />
      <div className="room-head">
        <button className="btn ghost small" type="button" onClick={() => enter(null)}>
          ← 수장고 지도
        </button>
        <h3>
          <span className="mono">방 {room.id}</span> {room.name}
        </h3>
      </div>

      {/* 세로로 든 폰과 태블릿에서만 보이는 안내. 가로로 눕히면 전체 화면 방식이 된다 */}
      {stage && <p className="rotate-hint">화면을 가로로 돌려서 플레이하면 더 좋아요. 방이 화면 가득 보이고 스크롤이 줄어요.</p>}

      {/* 전체 화면 방식의 입장 전 화면에만 보이는 방 이름판 */}
      {stage && phase === 'pre' && (
        <div className="stage-title" aria-hidden="true">
          <span className="mono">방 {room.id} · {room.guard}</span>
          <b>{room.name}</b>
          <p>
            {room.how.split(/(?<=[.!?])\s+/).map((sent, i) => (
              <span key={i} className="sent">
                {sent}{' '}
              </span>
            ))}
          </p>
        </div>
      )}

      {!preAnswered && quiz && <Quiz quiz={quiz} mode="pre" onAnswer={(c) => {
            answerPre(room.id, c)
            track({ kind: 'quiz', room: room.id, phase: 'pre', choice: c })
            toTop()
          }} />}

      {preAnswered && cleared && replay && (
        <p className="replay-note" role="status">
          이미 통과한 방이에요 <span className="stars" aria-label={`지난 기록 별 ${stars}개`}>{starText(stars)}</span> <span className="replay-more">다시 풀면 더 좋은 기록만 남아요.</span>
        </p>
      )}

      {preAnswered && cleared && !replay && (
        <div className="cleared-panel" role="status">
          <ClearClip key={room.id} room={room.id} />
          <p className="cleared-title">
            <span className="stamp small" aria-hidden="true">
              통과
            </span>
            문이 열렸습니다 <span className="stars" aria-label={`별 ${stars}개`}>{starText(stars)}</span>
          </p>
          <p className="cleared-lesson">
            <b>이 방에서 배운 것</b> {room.lesson}
          </p>
          {annex ? (
            <p className="cleared-clue">
              <b>점검 기록에 적음</b> {clues[room.id] ?? '…'}
            </p>
          ) : (
            <p className="cleared-clue">
              <b>단서 수첩에 적음</b> {clues[room.id] ?? '…'} <span className="muted">정문 암호에 쓰입니다.</span>
            </p>
          )}
          {quiz && !postAnswered && <Quiz quiz={quiz} mode="post" onAnswer={(c) => {
                quizJustAnswered.current = true
                answerPost(room.id, c)
                track({ kind: 'quiz', room: room.id, phase: 'post', choice: c })
              }} />}
          {quiz && postAnswered && (
            <p ref={quizResultRef} className={quizCorrect(room, progress.post) ? 'quiz-result good' : 'quiz-result bad'}>
              <b>퀴즈 결과</b>
              {quizCorrect(room, progress.post) ? '✓ 정답입니다.' : `아쉽습니다. 정답은 "${quiz.options[quiz.answer]}"입니다.`}{' '}
              {quizCorrect(room, progress.pre) ? '입장 전에도 맞힌 문제입니다.' : '입장 전에는 맞히지 못한 문제입니다.'}
            </p>
          )}
          <div className="cta">
            {nextId !== undefined && (
              <button className="btn" type="button" onClick={() => enter(nextId)}>
                다음 방으로
              </button>
            )}
            <button className={nextId === undefined ? 'btn' : 'btn ghost'} type="button" onClick={() => enter(null)}>
              {nextId === undefined && !annex ? '정문으로 가기' : '지도로 돌아가기'}
            </button>
          </div>
        </div>
      )}

      {preAnswered && room.id === 1 && <Room1CrossExam key={runKey} demoControls={demoControls} onSolved={solved} />}
      {preAnswered && room.id === 2 && <Room2Inspection key={runKey} solvedBefore={false} onSolved={solved} start={r2Start} />}
      {preAnswered && room.id === 3 && <Room3Search key={runKey} solvedBefore={false} demoControls={demoControls} onSolved={solved} />}
      {preAnswered && room.id === 4 && <Room4Temperature key={runKey} onSolved={solved} />}
      {preAnswered && room.id === 5 && <Room5Gatekeeper key={runKey} onSolved={solved} />}
      {finale && (
        <HardFinale
          room={room.id}
          onDone={() => {
            const s = finale
            setFinale(null)
            finish(s)
          }}
        />
      )}
    </div>
    </>
  )
}
