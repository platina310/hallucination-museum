// 전체 화면 방식의 '설정' 메뉴가 쓰는 것: 메뉴 안의 빈자리(방이 제 단추를 끼워 넣는 곳)와, 지금 전체 화면 방식인지 알려 주는 훅
import { useEffect, useSyncExternalStore } from 'react'

// 전체 화면 방식이 적용되는 화면 (index.css의 적용 범위와 같다): PC와 가로로 눕힌 태블릿, 가로로 눕힌 폰
export const STAGE_QUERY =
  '(orientation:landscape) and (min-width:1000px) and (min-height:560px), (orientation:landscape) and (min-width:600px) and (min-height:230px) and (max-height:559.98px)'

let slot: HTMLElement | null = null
const subs = new Set<() => void>()

export function setMenuSlot(el: HTMLElement | null) {
  if (slot === el) return
  slot = el
  subs.forEach((f) => f())
}
function subscribeSlot(f: () => void) {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}

/** 설정 메뉴 안의 빈자리. 메뉴가 화면에 없으면 null */
export function useMenuSlot(): HTMLElement | null {
  return useSyncExternalStore(
    subscribeSlot,
    () => slot,
    () => null,
  )
}

function subscribeLayout(f: () => void) {
  const mq = window.matchMedia(STAGE_QUERY)
  mq.addEventListener('change', f)
  return () => mq.removeEventListener('change', f)
}

/** 지금 화면이 전체 화면 방식인지. 세로로 든 폰과 좁은 창에서는 false */
export function useStageLayout(): boolean {
  return useSyncExternalStore(
    subscribeLayout,
    () => window.matchMedia(STAGE_QUERY).matches,
    () => false,
  )
}

/** 전체 화면 방식에서, 살펴본 결과 칸이 펼쳐져 있을 때 장면과 그 칸 밖을 누르면(다른 일을 시작하면) 한 줄로 접는다.
 *  방금 찾은 것은 왼쪽 판의 목록에 남아 있으므로, 접어도 잃는 것이 없다 */
export function useFoldAway(open: boolean, fold: (v: boolean) => void) {
  const stage = useStageLayout()
  useEffect(() => {
    if (!open || !stage) return
    const on = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest('.scene-look, .gallery, .scene, .spot-list')) return
      fold(true)
    }
    document.addEventListener('pointerdown', on)
    return () => document.removeEventListener('pointerdown', on)
  }, [open, stage, fold])
}
