// 숨은 엔딩 「새벽 교대」. 정문으로 탈출하고 별관 두 방까지 통과하면 열린다.
// 새 그림이나 영상을 만들지 않고, 방을 통과할 때 나오는 영상의 마지막 장면 다섯 장을 기념사진처럼 쓰고 나머지는 글로 채웠다.
// 문지기 다섯이 저마다 그 방에서 배운 것을 한마디씩 하고, 끝에 관장 AI가 명예 점검원 임명장을 준다.
// 처음 열렸을 때 한 번은 저절로 뜨고, 그 뒤에는 지도에 있는 단추로 다시 볼 수 있다.
import { useEffect, useRef, useState } from 'react'
import type { Progress } from '../game/progress'
import { starsOf, starText } from '../game/progress'
import { ANNEX_IDS, ROOMS } from '../game/rooms'

const SEEN_KEY = 'mukbigwon.hidden.seen'

const LINES: { room: number; line: string; alt: string }[] = [
  { room: 1, line: '비밀을 지시문에 적어 두면 저는 못 지켜요. 다음부터는 저한테 맡기지 말고, 아예 다른 데 두세요.', alt: '도 씨가 경비실에서 멋쩍게 고개를 숙이고 있다' },
  { room: 2, line: '이제 설명할 때 출처부터 대겠습니다. 없는 출처는… 없다고 말하고요.', alt: '루미가 「새벽 항구」 옆에서 태블릿을 끌어안고 웃는다' },
  { room: 3, line: '나는 찾아 준 문서만큼만 답하네. 오래된 문서가 걸리면 날짜부터 보게나.', alt: '고 선생이 책을 토닥이며 웃고, 벽의 키패드에 초록 불이 들어와 있다' },
  { room: 4, line: '사실을 물을 땐 다이얼을 낮게, 제목을 지을 땐 높게. 낮춘다고 답이 맞아지는 건 아니지만요.', alt: '조절기 모락의 화면이 웃는 얼굴이고 다이얼 바늘이 가운데에 있다' },
  { room: 5, line: '지시문에 입력 검사, 출력 검사까지 겹쳤습니다. 손님 질문에는 답했고요. 이상 무!', alt: '신입 문지기 새벽이 안테나 불을 켜고 경례한다' },
]
const LAST = LINES.length // 마지막 장: 임명장

function seen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return true
  }
}
function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1')
  } catch {
    // 저장이 막힌 브라우저에서는 그냥 넘어간다
  }
}

export default function HiddenEnding({ progress }: { progress: Progress }) {
  const annexDone = ANNEX_IDS.filter((id) => progress.cleared.includes(id)).length
  const unlocked = progress.escaped && annexDone === ANNEX_IDS.length
  // 처음 열렸을 때 한 번은 저절로 보여 준다
  const [open, setOpen] = useState(() => unlocked && !seen())
  const [step, setStep] = useState(0)
  const show = useRef<HTMLDivElement>(null)
  // 작은 화면에서는 장면을 넘길 때마다 맨 위(사진)부터 보이게 한다
  useEffect(() => {
    if (open) show.current?.scrollTo(0, 0)
  }, [open, step])

  useEffect(() => {
    if (!open) return
    markSeen()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
      else if (e.key === 'ArrowRight') setStep((s) => Math.min(LAST, s + 1))
      else if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1))
    }
    window.addEventListener('keydown', onKey)
    // 엔딩이 떠 있는 동안 뒤의 지도가 스크롤되지 않게
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.documentElement.style.overflow = prev
    }
  }, [open])

  if (!progress.escaped) return null
  if (!unlocked) {
    return (
      <p className="hidden-tease">
        <b>숨은 엔딩</b> 별관 방 두 개를 모두 통과하면 열립니다 <span className="mono">({annexDone} / {ANNEX_IDS.length})</span>
      </p>
    )
  }

  const totalStars = ROOMS.reduce((n, r) => n + starsOf(r.id, progress.stats[r.id]), 0)
  const cur = LINES[Math.min(step, LAST - 1)]
  const room = ROOMS.find((r) => r.id === cur.room)

  return (
    <>
      <div className="hidden-end" role="status">
        <div>
          <h3>숨은 엔딩이 열렸습니다</h3>
          <p>별관까지 점검을 마친 사람에게만 보이는 뒷이야기 「새벽 교대」. 문지기 다섯이 한마디씩 남겼습니다.</p>
        </div>
        <button
          className="btn"
          type="button"
          onClick={() => {
            setStep(0)
            setOpen(true)
          }}
        >
          숨은 엔딩 보기
        </button>
      </div>

      {open && (
        <div className="hidden-show" role="dialog" aria-modal="true" aria-label="숨은 엔딩 새벽 교대" ref={show}>
          <div className="hs-inner">
            <p className="hs-kicker">숨은 엔딩</p>
            <h2>새벽 교대</h2>

            {step < LAST ? (
              <>
                <figure className="hs-photo" key={cur.room}>
                  <img src={`/video/clear-${cur.room}.jpg`} alt={cur.alt} draggable={false} />
                  <figcaption>
                    방 {cur.room} · {room?.name}
                  </figcaption>
                </figure>
                <div className="hs-dlg">
                  <span className="hs-who">{room?.guard}</span>
                  <p>{cur.line}</p>
                </div>
              </>
            ) : (
              <div className="hs-cert">
                <p className="hs-ai">
                  <span className="hs-who">관장 AI</span> 본관만 지나가는 분이 대부분입니다. 별관까지 점검을 마친 분은 드뭅니다. 제 기록에 새로 적어 두겠습니다.
                </p>
                <div className="hs-paper">
                  <span className="stamp small" aria-hidden="true">
                    임명
                  </span>
                  <h3>명예 점검원 임명장</h3>
                  <p>위 사람은 한빛미술관 수장고의 방 다섯 개와 정문 점검을 모두 마쳤으므로 명예 점검원으로 임명함</p>
                  <ul>
                    {ROOMS.map((r) => (
                      <li key={r.id}>
                        <b>{r.name}</b> <span className="hs-stars">{starText(starsOf(r.id, progress.stats[r.id]))}</span>
                        <span className="hs-concept">{r.concept}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="hs-sign">
                    별 {totalStars} / {ROOMS.length * 3} · 한빛미술관 관장 AI
                  </p>
                </div>
              </div>
            )}

            <ol className="hs-strip" aria-label="장면 순서">
              {LINES.map((l, i) => (
                <li key={l.room}>
                  <button type="button" className={i === step ? 'on' : i < step ? 'seen' : undefined} aria-label={`${i + 1}번째 장면`} aria-current={i === step} onClick={() => setStep(i)}>
                    <img src={`/video/clear-${l.room}.jpg`} alt="" draggable={false} />
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className={step === LAST ? 'on cert' : 'cert'} aria-label="임명장" aria-current={step === LAST} onClick={() => setStep(LAST)}>
                  임명장
                </button>
              </li>
            </ol>

            <div className="hs-ctl">
              {step > 0 && (
                <button type="button" className="btn ghost" onClick={() => setStep((s) => s - 1)}>
                  ← 이전
                </button>
              )}
              {step < LAST ? (
                <button type="button" className="btn" autoFocus onClick={() => setStep((s) => s + 1)}>
                  {step === LAST - 1 ? '임명장 받기 →' : '다음 →'}
                </button>
              ) : (
                <button type="button" className="btn" autoFocus onClick={() => setOpen(false)}>
                  지도로 돌아가기
                </button>
              )}
              {step < LAST && (
                <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                  닫기
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
