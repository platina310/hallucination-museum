// 전체 화면 방식의 '설정' 메뉴. 모드, 소리, 전체 화면, 살펴볼 곳 표시, 처음부터 다시처럼 가끔만 쓰는 단추를
// 맨 위 줄의 단추 하나에 모은다. 세로로 든 폰과 지도에서는 예전처럼 단추가 그대로 늘어선다(CSS).
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { setMenuSlot, useMenuSlot, useStageLayout } from '../game/stageMenu'

export default function StageMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const el = root.current
    // 메뉴 밖을 누르거나 Esc를 누르면 닫는다. 방이 끼워 넣은 단추 가운데 누르면 화면이 바뀌는 것(처음부터 다시)은 누른 뒤 닫는다
    const out = (e: PointerEvent) => {
      if (el && e.target instanceof Node && !el.contains(e.target)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const picked = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('[data-menu-close]')) setOpen(false)
    }
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', key)
    el?.addEventListener('click', picked)
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('keydown', key)
      el?.removeEventListener('click', picked)
    }
  }, [open])

  return (
    <span className={open ? 'stage-menu open' : 'stage-menu'} ref={root}>
      <button type="button" className="toggle menu-btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <span aria-hidden="true">⚙</span> 설정
      </button>
      <span className="flow-tools" id={id}>
        {children}
        <span className="menu-slot" ref={setMenuSlot} />
      </span>
    </span>
  )
}

/** 방 안의 단추를 전체 화면 방식에서는 설정 메뉴 안으로 옮겨 그린다. 그 밖의 화면에서는 제자리에 그린다 */
export function InMenu({ children, only = false }: { children: ReactNode; only?: boolean }) {
  const slot = useMenuSlot()
  const stage = useStageLayout()
  // only: 설정 메뉴에만 두는 단추. 메뉴가 없는 화면에서는 그리지 않는다
  return stage && slot ? createPortal(children, slot) : only ? null : <>{children}</>
}

/** 처음부터 다시. 전체 화면 방식에서는 설정 메뉴 안에 두고, 다시 시작해야만 하는 때(need)에만 제자리에도 보인다 */
export function ResetButton({ onClick, disabled = false, need = false, className = 'btn ghost small gap-top' }: { onClick: () => void; disabled?: boolean; need?: boolean; className?: string }) {
  const slot = useMenuSlot()
  const stage = useStageLayout()
  const inline = (
    <button className={className} type="button" onClick={onClick} disabled={disabled}>
      처음부터 다시
    </button>
  )
  if (!(stage && slot)) return inline
  return (
    <>
      {createPortal(
        <button className="toggle" type="button" data-menu-close onClick={onClick} disabled={disabled}>
          이 방 처음부터 다시
        </button>,
        slot,
      )}
      {need && inline}
    </>
  )
}
