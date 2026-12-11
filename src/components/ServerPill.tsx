// AI 서버 상태 표시. 서버 주소가 없으면 아무것도 보여 주지 않는다.
// 서버가 잠들어 있어도 게임은 정해진 대본으로 계속된다는 것을 알려 준다.
import { useEffect, useSyncExternalStore } from 'react'
import { getPresenterState, getServerState, subscribeServer, wakeServer } from '../api'

// [넓은 화면에서만 끼우는 말, 늘 보이는 말, 넓은 화면에서만 덧붙이는 말].
// 좁은 화면에서는 위쪽 줄이 길어지지 않게 "AI 연결됨"처럼 줄여 보인다
const TEXT = {
  none: ['', '', ''],
  waking: ['서버 ', '깨우는 중', '그동안은 대본으로 답해요'],
  on: ['서버 ', '연결됨', 'Gemini가 답해요'],
  off: ['서버가 ', '쉬는 중', '대본으로 답해요'],
} as const

export default function ServerPill() {
  const state = useSyncExternalStore(subscribeServer, getServerState, getServerState)
  useEffect(() => {
    wakeServer()
  }, [])
  const presenter = useSyncExternalStore(subscribeServer, getPresenterState, getPresenterState)
  if (state === 'none') return null
  return (
    <span className={`pill server ${state === 'on' ? 'ok' : 'plan'}`} role="status" title={`AI ${TEXT[state][0]}${TEXT[state][1]} · ${TEXT[state][2]}`}>
      AI <span className="wide-only">{TEXT[state][0]}</span>
      {TEXT[state][1]}
      <span className="wide-only"> · {TEXT[state][2]}</span>
      {presenter === 'on' && state === 'on' ? ' · 발표자 모드' : ''}
    </span>
  )
}
