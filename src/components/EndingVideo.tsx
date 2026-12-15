// 정문을 나서면 보여 주는 엔딩 영상(27초). 인트로처럼 눌러야 소리와 함께 나온다.
// 정문이 열리고, 새벽 계단으로 걸어 나가고, 문지기 셋이 손을 흔든다.
// 영상 속에 대사 자막 상자가 들어 있어서, 브라우저 기본 조작 줄을 쓰면 시간 표시가 자막을 덮는다. 그래서 조작 단추를 영상 아래에 따로 둔다.
import { useEffect, useRef, useState } from 'react'
import { holdBgm, releaseBgm } from '../game/bgmPlayer'
import { stopVoice } from '../game/voice'
import { markEndingSeen } from '../game/endingSeen'

/** lead: 막 탈출해서 지도 맨 위에 둘 때. 영상 전체가 화면 안에 들어오게 그 자리로 옮겨 준다 */
export default function EndingVideo({ lead = false }: { lead?: boolean }) {
  const section = useRef<HTMLElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!lead) return
    // 지도가 맨 위로 올라간 뒤에 맞춘다
    const t = window.setTimeout(() => section.current?.scrollIntoView({ block: 'center' }), 150)
    return () => window.clearTimeout(t)
  }, [lead])

  function play() {
    stopVoice()
    holdBgm()
    setStarted(true)
    markEndingSeen()
    // 영상 전체가 화면 안에 들어오게 가운데로 옮긴다
    section.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    void video.current?.play()
  }
  function toggle() {
    const v = video.current
    if (!v || !started) return
    if (v.paused) void v.play()
    else v.pause()
  }
  function restart() {
    const v = video.current
    if (!v) return
    v.currentTime = 0
    void v.play()
  }
  function full() {
    const v = video.current
    if (v?.requestFullscreen) void v.requestFullscreen()
  }

  return (
    <section className="ending" aria-label="엔딩 영상" ref={section}>
      <div className="intro-frame">
        <video
          ref={video}
          src="/video/ending.mp4"
          poster="/video/ending-poster.jpg"
          preload="none"
          playsInline
          onClick={toggle}
          onEnded={() => {
            releaseBgm()
            setPlaying(false)
          }}
          onPause={() => {
            releaseBgm()
            setPlaying(false)
          }}
          onPlay={() => {
            holdBgm()
            setPlaying(true)
          }}
          aria-label="엔딩 영상. 관장 AI가 정문을 열고, 새벽빛 속으로 걸어 나가면 문지기 셋이 손을 흔들며 배웅한다. 화면에 대사가 자막으로 나온다."
        />
        {!started && (
          <button type="button" className="intro-play" data-no-bgm onClick={play}>
            <span aria-hidden="true">▶</span> 엔딩 보기 <span className="mono">27초 · 소리 있음</span>
          </button>
        )}
      </div>
      {started && (
        <div className="ending-ctl">
          <button type="button" data-no-bgm onClick={toggle}>
            {playing ? '❚❚ 멈춤' : '▶ 이어 보기'}
          </button>
          <button type="button" data-no-bgm onClick={restart}>
            ↺ 처음부터
          </button>
          <button type="button" data-no-bgm onClick={full}>
            전체 화면
          </button>
        </div>
      )}
    </section>
  )
}
