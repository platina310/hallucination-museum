// 방을 통과하면 문지기가 반응하는 짧은 영상(4초, 소리 없음). 손그림 배경과 표정 그림을 첫 장면으로 Seedance 2.5가 움직였다.
// 소리가 없어 저절로 틀 수 있다. 움직임 줄이기를 켠 사람에게는 마지막 장면만 보여 준다.
const ALT: Record<number, string> = {
  1: '도 씨가 뒷머리를 긁으며 멋쩍게 웃고 고개를 숙인다. 뒤의 CCTV 화면이 깜빡인다.',
  2: '도슨트 루미가 태블릿을 끌어안고 「새벽 항구」 옆에서 꾸벅 인사한다.',
  3: '고 선생이 책을 두어 번 토닥이며 고개를 끄덕이고, 벽의 키패드 불이 초록으로 바뀐다.',
  4: '조절기 모락의 화면이 웃는 얼굴이 되고 다이얼 바늘이 가운데에 멈춘다.',
  5: '신입 문지기 새벽이 안테나 불을 반짝이며 팔을 들어 경례한다.',
}

function still(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function ClearClip({ room }: { room: number }) {
  const alt = ALT[room]
  if (!alt) return null
  const quiet = still()
  return (
    <div className="clear-clip">
      <video
        src={`/video/clear-${room}.mp4`}
        poster={`/video/clear-${room}.jpg`}
        autoPlay={!quiet}
        muted
        playsInline
        preload={quiet ? 'none' : 'auto'}
        aria-label={alt}
      />
    </div>
  )
}
