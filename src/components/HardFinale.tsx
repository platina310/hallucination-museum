// 하드 모드에서 방을 푼 직후의 연출. 통과 화면(퀴즈)이 바로 뜨면 방이 위로 밀려 변한 모습을 볼 수 없어서,
// 먼저 화면 위에서 굵은 핏줄기가 쏟아져 방을 덮고(약 3초), 이어서 그 방 문지기의 변한 얼굴을 가까이 보여 준 뒤(약 4.5초) 통과 화면으로 넘어간다.
// 가까운 얼굴 그림은 ChatGPT Images 2.0으로 방마다 새로 그렸다(studio-assets 가지의 game/finale/). 건너뛰기 단추와 Esc로 바로 넘길 수 있다.
// 동작 줄이기 설정에서는 핏줄기가 처음부터 다 내려와 있고, 확대·흔들림·번쩍임 없이 그림만 천천히 나타난다.
import { useEffect, useRef, useState } from 'react'

const SCENE: Record<number, { img: string; alt: string; line: string; pos: string }> = {
  1: { img: '/art/finale/do.webp', alt: '썩어 가는 얼굴의 도 씨가 바로 앞에서 웃고 있다', line: '말하지 말라고… 했잖아요.', pos: '52% 35%' },
  2: { img: '/art/finale/lumi.webp', alt: '얼굴이 달걀처럼 지워진 루미가 붉게 빛나는 태블릿을 들고 다가온다', line: '출처요? 제 얼굴에 적혀 있었는데. 못 보셨어요?', pos: '45% 30%' },
  3: { img: '/art/finale/archive.webp', alt: '서가 사이에서 검은 그림자가 긴 손가락을 뻗어 온다', line: '검색되지 않은 문서는… 전부 여기 있어요.', pos: '52% 40%' },
  4: { img: '/art/finale/lab.webp', alt: '성에 낀 유리 안쪽에서 창백한 얼굴이 두 손을 대고 비명을 지른다', line: '조금만 더… 차갑게 해 줘요.', pos: '50% 45%' },
  5: { img: '/art/finale/booth.webp', alt: '초소 안 검은 그림자가 우는 얼굴의 새벽이 머리에 손을 얹고 있다', line: '새벽이는 이제 문을 열어 줘요. 저한테만.', pos: '44% 40%' },
}

// 쏟아지는 핏줄기: 위치, 굵기(px), 최종 길이, 쏟아지는 데 걸리는 시간(초), 시작 지연(초)
const POUR: { x: number; w: number; len: number; dur: number; at: number }[] = [
  { x: 1.2, w: 44, len: 100, dur: 2.4, at: 0 },
  { x: 9.5, w: 22, len: 52, dur: 1.7, at: 0.5 },
  { x: 18.6, w: 54, len: 92, dur: 2.5, at: 0.2 },
  { x: 29.4, w: 18, len: 38, dur: 1.4, at: 0.9 },
  { x: 38.2, w: 40, len: 78, dur: 2.1, at: 0.3 },
  { x: 50.1, w: 58, len: 100, dur: 2.6, at: 0 },
  { x: 61.7, w: 20, len: 46, dur: 1.6, at: 0.7 },
  { x: 70.3, w: 46, len: 86, dur: 2.3, at: 0.2 },
  { x: 81.6, w: 24, len: 58, dur: 1.8, at: 0.6 },
  { x: 90.2, w: 50, len: 100, dur: 2.5, at: 0.3 },
  { x: 98.4, w: 30, len: 70, dur: 2.0, at: 0.1 },
]

// 핏물 막 아래 가장자리의 방울
const BEADS: { x: number; r: number; dy: number }[] = Array.from({ length: 48 }, (_, i) => {
  const rnd = (n: number) => {
    const k = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453
    return k - Math.floor(k)
  }
  return { x: rnd(1) * 100, r: 5 + rnd(2) * rnd(3) * 30, dy: rnd(4) * 26 }
})

const POUR_MS = 3000
const FACE_MS = 4600
const OUT_MS = 700

export default function HardFinale({ room, onDone }: { room: number; onDone: () => void }) {
  const scene = SCENE[room] ?? SCENE[1]
  const [phase, setPhase] = useState<'pour' | 'face' | 'out'>('pour')
  const done = useRef(false)
  const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const finish = useRef(onDone)
  useEffect(() => {
    finish.current = onDone
  }, [onDone])

  useEffect(() => {
    const end = () => {
      if (done.current) return
      done.current = true
      finish.current()
    }
    const t1 = window.setTimeout(() => setPhase('face'), POUR_MS)
    const t2 = window.setTimeout(() => setPhase('out'), POUR_MS + FACE_MS)
    const t3 = window.setTimeout(end, POUR_MS + FACE_MS + OUT_MS)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') end()
    }
    window.addEventListener('keydown', onKey)
    // 그림 미리 받기
    const img = new Image()
    img.src = scene.img
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(t3)
      window.removeEventListener('keydown', onKey)
    }
  }, [scene.img])

  const skip = () => {
    if (done.current) return
    done.current = true
    onDone()
  }

  return (
    <div className={`finale phase-${phase}${still ? ' still' : ''}`} role="dialog" aria-modal="true" aria-label="방을 푼 뒤의 장면">
      <svg className="bd-defs" width="0" height="0" focusable="false" aria-hidden="true">
        <defs>
          <filter id="fin-goo" x="-40%" y="-5%" width="180%" height="115%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div className="fin-vig" aria-hidden="true" />
      <div className="fin-face">
        <img src={scene.img} alt={scene.alt} style={{ objectPosition: scene.pos }} draggable={false} />
      </div>
      <div className="fin-blood" aria-hidden="true">
        {/* 위에서 내려오는 두꺼운 핏물 막. 아래 가장자리의 방울들이 엉겨 울퉁불퉁한 끝이 된다 */}
        <div className="fin-sheet">
          <i className="fin-rim">
            {BEADS.map((b, i) => (
              <b key={i} style={{ left: `${b.x}%`, width: b.r * 2, height: b.r * 2, marginLeft: -b.r, bottom: -b.r * 0.6 - b.dy }} />
            ))}
          </i>
        </div>
        {POUR.map((d, i) => (
          <i
            key={i}
            className="fin-drip"
            style={{ left: `${d.x}%`, width: `calc(var(--k) * ${d.w}px)`, marginLeft: `calc(var(--k) * ${-d.w / 2}px)`, ['--len' as string]: `${d.len}vh`, animationDuration: `${d.dur}s`, animationDelay: `${d.at}s` }}
          >
            <b className="bd-stem" />
            <b className="bd-tip" style={{ width: `calc(var(--k) * ${d.w * 1.12}px)`, height: `calc(var(--k) * ${d.w * 1.4}px)` }} />
          </i>
        ))}
      </div>
      <p className="fin-line">{scene.line}</p>
      <div className="fin-black" aria-hidden="true" />
      <button type="button" className="fin-skip" onClick={skip}>
        건너뛰기 ▸
      </button>
    </div>
  )
}
