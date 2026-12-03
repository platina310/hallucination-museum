// 정문을 나서면 보여 주는 엔딩 영상(27초). 인트로처럼 눌러야 소리와 함께 나온다.
// 정문이 열리고, 새벽 계단으로 걸어 나가고, 문지기 셋이 손을 흔든다.
import { useRef, useState } from 'react'
import { holdBgm, releaseBgm } from '../game/bgmPlayer'
import { stopVoice } from '../game/voice'

export default function EndingVideo() {
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)

  function play() {
    stopVoice()
    holdBgm()
    setStarted(true)
    void video.current?.play()
  }

  return (
    <section className="ending" aria-label="엔딩 영상">
      <div className="intro-frame">
        <video
          ref={video}
          src="/video/ending.mp4"
          poster="/video/ending-poster.jpg"
          preload="none"
          playsInline
          controls={started}
          onEnded={releaseBgm}
          onPause={releaseBgm}
          onPlay={holdBgm}
          aria-label="엔딩 영상. 관장 AI가 정문을 열고, 새벽빛 속으로 걸어 나가면 문지기 셋이 손을 흔들며 배웅한다. 화면에 대사가 자막으로 나온다."
        />
        {!started && (
          <button type="button" className="intro-play" data-no-bgm onClick={play}>
            <span aria-hidden="true">▶</span> 엔딩 보기 <span className="mono">27초 · 소리 있음</span>
          </button>
        )}
      </div>
    </section>
  )
}
