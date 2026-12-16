// 발표자 우선 모드. 시연하는 사람이 암호를 넣어 두면, 다른 사람이 몰려도 이 화면은 Gemini 답을 받는다.
// 서버 주소가 없으면(대본만 쓰는 화면) 보여 주지 않는다.
import { useState, useSyncExternalStore } from 'react'
import type { FormEvent } from 'react'
import { getPresenterState, setPresenterKey, subscribeServer, usingMock } from '../api'
import { bgmPlayer, setBgmWanted } from '../game/bgmPlayer'
import { loadDemoAll } from '../game/demoSave'

const NOTE = {
  off: '',
  checking: '확인하는 중이에요.',
  on: '발표자 모드가 켜졌어요. 이 브라우저의 요청은 Gemini 몫을 먼저 받아요.',
  wrong: '암호가 맞지 않아요. 다시 넣어 주세요.',
  unavailable: '서버에 확인하지 못했어요. 서버가 깨어난 뒤 다시 해 보세요. 서버에 발표자 암호가 설정돼 있지 않아도 이렇게 나와요.',
} as const

// 발표 때 탭으로 열어 둘 화면. 위에서부터 누르면 새 탭이 이 순서로 열린다 (주소 끝의 #go=…는 EscapeGame이 읽는다)
const SCREENS: { href: string; label: string }[] = [
  { href: '/game#go=scene1', label: '탭 2 · 지시의 방 심문 장면' },
  { href: '/game#go=3', label: '탭 3 · 서가의 방' },
  { href: '/game#go=scene2', label: '탭 4 · 환각의 방 (모드 전환)' },
  { href: '/game#go=5', label: '탭 5 · 문지기의 방' },
  { href: '/stats', label: '탭 6 · 분석 페이지' },
  { href: '/game#go=map', label: '탭 7 · 지도와 숨은 엔딩' },
  { href: 'https://www.koreaherald.com/article/10970052', label: '탭 8 · 기사 화면' },
]

// allCleared: 방 다섯 개와 정문을 모두 통과한 판인지 (EscapeGame이 넘긴다)
export default function Presenter({ allCleared = false }: { allCleared?: boolean }) {
  const state = useSyncExternalStore(subscribeServer, getPresenterState, getPresenterState)
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  // 불러오면 이 브라우저의 기록이 지워지므로 한 번 더 눌러야 불러온다
  const [sure, setSure] = useState(false)

  if (usingMock) return null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || key.trim() === '') return
    setBusy(true)
    await setPresenterKey(key.trim())
    // 발표자 모드는 배경음을 끈 채로 시작한다. 설정에서 다시 켤 수 있다
    if (getPresenterState() === 'on') {
      setBgmWanted(false)
      bgmPlayer().pause()
    }
    setKey('')
    setBusy(false)
  }

  if (state === 'on') {
    return (
      <div className="presenter on">
        <span className="pill ok" role="status">
          발표자 모드
        </span>
        <span className="muted">이 브라우저의 요청은 Gemini 몫을 먼저 받아요.</span>
        <button type="button" className="toggle" data-no-bgm onClick={() => void setPresenterKey('')}>
          끄기
        </button>
        <div className="presenter-demo" role="group" aria-label="발표 준비">
          <b>발표 준비</b>
          {allCleared ? (
            <>
              <span className="muted presenter-hint">다 통과한 판이에요. Ctrl(맥은 ⌘)을 누른 채 왼쪽부터 차례로 누르면 이 탭 오른쪽에 발표 순서대로 열려요. 마지막 단추는 이 탭을 팀 페이지로 바꿔요.</span>
              {SCREENS.map((sc) => (
                <a key={sc.href} className="toggle" data-no-bgm href={sc.href} target="_blank" rel="noreferrer">
                  {sc.label}
                </a>
              ))}
              <a className="toggle" data-no-bgm href="/#since">
                탭 1 · 팀 페이지 (이 탭)
              </a>
            </>
          ) : (
            <>
              <span className="muted">{sure ? '이 브라우저의 지금 기록이 지워져요. 한 번 더 누르면 불러와요.' : '미리 플레이해 두지 못한 컴퓨터에서, 다 통과한 판을 불러와요.'}</span>
              <button type="button" className="toggle" data-no-bgm onClick={() => (sure ? void loadDemoAll() : setSure(true))}>
                {sure ? '지우고 불러오기' : '다 통과한 판 불러오기'}
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="presenter">
      <button type="button" className="toggle" data-no-bgm aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        발표자 모드
      </button>
      {open && (
        <form onSubmit={(e) => void submit(e)}>
          <label htmlFor="presenter-key" className="sr-only">
            발표자 암호
          </label>
          <input
            id="presenter-key"
            type="password"
            autoComplete="off"
            placeholder="발표자 암호"
            maxLength={100}
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
          <button className="btn small" type="submit" disabled={busy || key.trim() === ''}>
            켜기
          </button>
          <p className="muted" role="status">
            {state === 'off' ? '시연하는 사람만 쓰는 기능이에요. 암호는 이 브라우저에만 저장돼요.' : NOTE[state]}
          </p>
        </form>
      )}
    </div>
  )
}
