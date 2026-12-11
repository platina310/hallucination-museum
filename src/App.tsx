import { Suspense, lazy, useEffect, useState } from 'react'
import Idea from './pages/Idea'

// 팀 페이지(발표 URL)만 먼저 싣고, 나머지 화면은 그 주소로 들어왔을 때 내려받는다.
// 한 묶음일 때는 팀 페이지만 봐도 게임 코드까지 모두 받았다.
const Game = lazy(() => import('./pages/Game'))
const Detail = lazy(() => import('./pages/Detail'))
const Stats = lazy(() => import('./pages/Stats'))

// 주소로 화면을 고른다.
//   /            팀 페이지 (발표 URL)
//   /game        게임. 5주차에 프로토타입 URL로 낸 /prototype도 같은 화면으로 이어진다
//   /detail      상세 자료
//   /stats       분석 페이지
// 화면 사이는 일반 링크로 이동한다. 통과한 방과 퀴즈 기록은 브라우저에 저장돼 있어 이동해도 이어진다.
type Route = 'idea' | 'game' | 'detail' | 'stats'

function routeOf(pathname: string): Route {
  const p = pathname.replace(/\/+$/, '')
  if (p === '/game' || p === '/prototype') return 'game'
  if (p === '/detail') return 'detail'
  if (p === '/stats') return 'stats'
  return 'idea'
}

const TITLES: Record<Route, string> = {
  idea: '환각 미술관 · 팀 페이지',
  game: '환각 미술관 · 게임',
  detail: '환각 미술관 · 상세 자료',
  stats: '환각 미술관 · 분석 페이지',
}

// 예전에 공유한 주소(끝에 #game)는 게임 주소로 보낸다.
function isLegacyGameLink() {
  return window.location.hash === '#game' && routeOf(window.location.pathname) === 'idea'
}

export default function App() {
  const route = routeOf(window.location.pathname)
  const [legacy, setLegacy] = useState(isLegacyGameLink)

  useEffect(() => {
    const onHash = () => setLegacy(isLegacyGameLink())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (legacy) window.location.replace('/game')
  }, [legacy])

  useEffect(() => {
    document.title = TITLES[route]
    // 예전 주소(/prototype)로 들어오면 주소 표시줄만 /game으로 바꾼다
    if (window.location.pathname.replace(/\/+$/, '') === '/prototype') window.history.replaceState(null, '', '/game' + window.location.search + window.location.hash)
  }, [route])

  // 다른 화면에서 "/detail#benchmark"처럼 구역까지 찍어 들어온 경우, 화면이 그려진 뒤 그 구역으로 내려간다.
  // 나중에 내려받는 화면은 조금 늦게 그려지므로, 그 구역이 나타날 때까지 잠깐 기다린다.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (id === '' || id === 'game') return
    let tries = 0
    const timer = window.setInterval(() => {
      const el = document.getElementById(id)
      tries += 1
      if (el) el.scrollIntoView()
      if (el || tries >= 40) window.clearInterval(timer)
    }, 50)
    return () => window.clearInterval(timer)
  }, [])

  if (legacy) return null
  if (route === 'idea') return <Idea />
  return (
    <Suspense
      fallback={
        <p className="page-loading" role="status">
          화면을 불러오는 중
        </p>
      }
    >
      {route === 'game' ? <Game /> : route === 'detail' ? <Detail /> : <Stats />}
    </Suspense>
  )
}
