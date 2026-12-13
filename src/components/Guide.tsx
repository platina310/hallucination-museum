// 방마다 같은 모양으로 쓰는 안내 요소: 임무, 다음 수, 힌트, 퀴즈
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Quiz as QuizData } from '../game/rooms'

export function Mission({ goal, steps, step, why }: { goal: ReactNode; steps: string[]; step: number; why: string }) {
  return (
    <div className="mission">
      <p className="mission-goal">
        <b>임무</b> {goal}
      </p>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={s} className={step > i + 1 ? 'done' : step === i + 1 ? 'now' : undefined}>
            {s}
          </li>
        ))}
      </ol>
      <p className="mission-why">{why}</p>
    </div>
  )
}

export function Coach({
  text,
  hints,
  opened,
  onOpen,
  done,
  className,
  stuck = false,
}: {
  text: string
  hints: string[]
  opened: number
  onOpen: () => void
  done: boolean
  className?: string // 방 안에 두는 것(in-room)과 오른쪽 칸에 두는 것을 화면 너비에 따라 하나만 보여 준다
  stuck?: boolean // 여러 번 막힌 것으로 보일 때. 힌트 단추를 눈에 띄게 하고, 힌트를 열어도 통과할 수 있다고 알려 준다
}) {
  const box = useRef<HTMLDivElement>(null)
  // 좁은 화면에서는 이 안내가 단추 아래에 있어 화면 밖으로 밀리기 쉽다. 안 보일 때만 이 자리로 오는 단추를 띄운다
  const inRoom = className?.includes('in-room') ?? false
  const [away, setAway] = useState<'up' | 'down' | null>(null)
  useEffect(() => {
    const el = box.current
    if (!inRoom || done || !el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setAway(e.isIntersecting ? null : e.boundingClientRect.top < 0 ? 'up' : 'down'))
    io.observe(el)
    return () => io.disconnect()
  }, [inRoom, done])
  const left = hints.length - opened
  const nudge = stuck && !done && left > 0

  function jump() {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    box.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })
  }

  return (
    <>
      <div ref={box} className={className ? `coach ${className}` : 'coach'}>
        <p role="status">
          <b>다음 수</b> {text}
        </p>
        {!done && (
          <button type="button" className={nudge ? 'toggle nudge' : 'toggle'} disabled={left <= 0} onClick={onOpen}>
            {left <= 0 ? '힌트 끝. 이제 조사관님 몫입니다' : `${nudge ? '막혔다면 힌트 열기' : '힌트 열기'} (${opened}/${hints.length})`}
          </button>
        )}
        {nudge && <p className="coach-nudge">힌트를 열어도 통과할 수 있어요. 별만 줄어요.</p>}
        {opened > 0 && (
          <ol className="hints">
            {hints.slice(0, opened).map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ol>
        )}
      </div>
      {inRoom && !done && away && (
        <button type="button" className={nudge ? 'coach-jump nudge' : 'coach-jump'} onClick={jump}>
          <span aria-hidden="true">{away === 'up' ? '↑' : '↓'}</span> 다음 수 · 힌트
        </button>
      )}
    </>
  )
}

// 입장 전과 탈출 후에 같은 문제를 낸다. 입장 전에는 정답을 알려 주지 않는다.
export function Quiz({
  quiz,
  mode,
  onAnswer,
}: {
  quiz: QuizData
  mode: 'pre' | 'post'
  onAnswer: (choice: number) => void
}) {
  const [picked, setPicked] = useState<number | null>(null)
  return (
    <div className="quiz">
      <p className="quiz-kicker mono">{mode === 'pre' ? '입장 전 한 문제' : '탈출 후 같은 문제'}</p>
      <p className="quiz-q">{quiz.question}</p>
      <div className="quiz-options" role="group" aria-label="보기">
        {quiz.options.map((o, i) => (
          <button key={o} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)}>
            {o}
          </button>
        ))}
        {mode === 'pre' && (
          <button type="button" aria-pressed={picked === -1} onClick={() => setPicked(-1)}>
            모르겠어요
          </button>
        )}
      </div>
      <div className="quiz-foot">
        <span className="muted">
          {mode === 'pre' ? '틀려도 들어갈 수 있습니다. 정답은 방을 나갈 때 알려 드립니다.' : '방에서 겪은 대로 골라 보세요.'}
        </span>
        <button className="btn" type="button" disabled={picked === null} onClick={() => picked !== null && onAnswer(picked)}>
          {mode === 'pre' ? '방에 들어가기' : '답 확인하기'}
        </button>
      </div>
    </div>
  )
}
