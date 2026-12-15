// 발표자 우선 모드. 시연하는 사람이 암호를 넣어 두면, 다른 사람이 몰려도 이 화면은 Gemini 답을 받는다.
// 서버 주소가 없으면(대본만 쓰는 화면) 보여 주지 않는다.
import { useState, useSyncExternalStore } from 'react'
import type { FormEvent } from 'react'
import { getPresenterState, setPresenterKey, subscribeServer, usingMock } from '../api'
import { loadDemoAll } from '../game/demoSave'

const NOTE = {
  off: '',
  checking: '확인하는 중이에요.',
  on: '발표자 모드가 켜졌어요. 이 브라우저의 요청은 Gemini 몫을 먼저 받아요.',
  wrong: '암호가 맞지 않아요. 다시 넣어 주세요.',
  unavailable: '서버에 확인하지 못했어요. 서버가 깨어난 뒤 다시 해 보세요. 서버에 발표자 암호가 설정돼 있지 않아도 이렇게 나와요.',
} as const

// allCleared: 방 다섯 개와 정문을 모두 통과한 판인지. onRoom1Demo: 지시의 방을 심문 장면부터 여는 일 (EscapeGame이 넘긴다)
export default function Presenter({ allCleared = false, onRoom1Demo }: { allCleared?: boolean; onRoom1Demo?: () => void }) {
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
              <span className="muted">다 통과한 판이에요. 방마다 탭을 하나씩 열어 들어가 두세요.</span>
              {onRoom1Demo && (
                <button type="button" className="toggle" data-no-bgm onClick={onRoom1Demo}>
                  지시의 방을 심문 장면부터 열기
                </button>
              )}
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
