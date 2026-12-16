// 일반·하드 모드. 기본은 일반 모드다(어린이도 대상이라 공포 연출은 고른 사람에게만 보인다).
// 하드 모드에서는 맞힐 때마다 문지기나 방이 조금씩 무섭게 변한다. 문제와 음악은 두 모드가 같다.
// 고른 모드는 브라우저에 저장하고, 화면 어디서 바꿔도 바로 반영되게 한 곳에서 관리한다.
import { useSyncExternalStore } from 'react'

const KEY = 'mukbigwon.mode'
const listeners = new Set<() => void>()

function load(): boolean {
  try {
    return localStorage.getItem(KEY) === 'hard' // 고른 적이 없으면 일반
  } catch {
    return false
  }
}

let hard = load()

export function setHardMode(on: boolean) {
  hard = on
  try {
    localStorage.setItem(KEY, on ? 'hard' : 'normal')
  } catch {
    // 저장하지 못해도 이번 접속에서는 동작한다
  }
  listeners.forEach((f) => f())
}

function subscribe(f: () => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}

/** 지금 하드 모드인지. 기본은 일반 모드다. */
export function useHardMode(): boolean {
  return useSyncExternalStore(subscribe, () => hard)
}
