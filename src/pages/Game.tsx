// 게임 화면 (/game). 5주차 LMS에 프로토타입 URL로 낸 /prototype도 이 화면으로 이어진다.
// 배포한 화면에서는 게임만 보인다. 주요 화면 목록과 시연용 조작은 서버 없이 대본만 쓰는 화면(개발용)에서만 보인다.
// 같은 화면 목록은 팀 페이지의 게임 구역에 있다.
import { useState } from 'react'
import EscapeGame from '../components/EscapeGame'
import { Pill } from '../components/Marks'
import { usingMock } from '../api'
import { SCREENS } from '../content/shared'

export default function Game() {
  const [demo, setDemo] = useState(false)

  return (
    <>
      <div className="top">
        <div className="wrap">
          <span className="mono brand">
            환각 미술관<span className="course"> · 게임</span>
          </span>
          <nav aria-label="화면 이동">
            <a href="/">팀 페이지</a>
            <a href="/detail">상세 자료</a>
          </nav>
        </div>
      </div>
      <main className="game">
        <div className="wrap">
          <h1 className="sr-only">환각 미술관 게임</h1>

          {usingMock && (
          <div className="proto-guide">
            <p>
              <b className="mono">게임</b> 본관 방 셋과 정문, 탈출 뒤에 열리는 별관 방 둘까지 플레이 가능. 환각의 방을 뺀 네 방은 서버의
              Gemini가 답변. 서버가 쉬는 중이거나 한도를 넘으면 정해진 대본으로 답변
            </p>
            <div className="proto-guide-ctl">
              <details>
                <summary>주요 화면 {SCREENS.length}개 보기</summary>
                <ol className="screens">
                  {SCREENS.map((s) => (
                    <li key={s.name}>
                      <b>{s.name}</b> <Pill kind={s.status}>{s.statusText}</Pill>
                      <span>{s.does}</span>
                    </li>
                  ))}
                </ol>
              </details>
              {/* 시연용 조작은 로딩과 오류 화면을 보여 줄 때 쓴다 */}
              <button className="toggle" type="button" aria-pressed={demo} onClick={() => setDemo((d) => !d)}>
                시연용 조작 {demo ? '켜짐' : '꺼짐'}
              </button>
            </div>
            {demo && (
              <p className="muted proto-guide-note">
                지시의 방과 서가의 방에 서버 상태(정상, 느림, 오류) 단추 표시. 로딩과 오류 화면을 확인할 때 사용
              </p>
            )}
          </div>
          )}

          <EscapeGame demoControls={demo} />
        </div>
      </main>
    </>
  )
}
