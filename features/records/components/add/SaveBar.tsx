'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useHydrated } from '@/lib/use-hydrated'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { ActionBar } from '@/components/patterns/ActionBar'
import { dayKind } from '@/components/patterns/fields'
import { dayName } from '@/features/dashboard/logic'

export interface SaveBarProps {
  online: boolean
  /** What stops the save ("ยังขาด ป้ายทะเบียน, ราคา"), one line each */
  problems: readonly string[]
  /** The form holds what was typed before the page was left */
  restored: boolean
  onClear: () => void
  day: string
  today: string
  /** Keys worth knowing, on a computer */
  keys?: ReactNode
}

export function Key({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-current px-1.5 font-sans text-caption">{children}</kbd>
}

/**
 * "บันทึกแล้วทำต่อ" is the main button: cars come one after the other. Ctrl+Enter (⌘ on a Mac)
 * presses it from anywhere on the page.
 */
export function SaveBar({ online, problems, restored, onClear, day, today, keys }: SaveBarProps) {
  // Not before React has taken over the form: the browser would submit it by itself (D-07)
  const ready = useHydrated()
  const next = useRef<HTMLButtonElement>(null)
  const kind = dayKind(day, today)

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.repeat || document.querySelector('dialog[open]')) return
      e.preventDefault()
      next.current?.click()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const line = 'flex flex-wrap items-center gap-x-2 text-body'
  const note = problems.length ? (
    <div role="alert" className="text-body font-semibold text-danger-text">
      {problems.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </div>
  ) : !online ? (
    <p className={line}>
      <Icon name="no-net" />
      รอเชื่อมต่อแล้วกดบันทึกอีกครั้ง
    </p>
  ) : restored || kind !== 'today' ? (
    <div className="grid grid-cols-1">
      {restored && (
        <p className={line}>
          กู้ข้อมูลที่กรอกค้างไว้แล้ว
          <Button variant="ghost" onClick={onClear}>
            ล้างฟอร์ม
          </Button>
        </p>
      )}
      {kind !== 'today' && (
        <p className={line}>
          <Icon name="calendar" />
          {kind === 'past' ? 'บันทึกย้อนหลัง' : 'บันทึกล่วงหน้า'} {dayName(day, day.slice(0, 4) !== today.slice(0, 4))}
        </p>
      )}
    </div>
  ) : null

  return (
    <ActionBar note={note} hint={keys && <p className="flex flex-wrap items-center gap-x-4 text-body text-text-secondary">{keys}</p>}>
      <Button type="submit" name="intent" value="save" variant="secondary" size="lg" disabled={!ready || !online} className="grow whitespace-nowrap md:min-w-32 md:grow-0">
        บันทึก
      </Button>
      <Button ref={next} type="submit" name="intent" value="continue" size="lg" disabled={!ready || !online} aria-keyshortcuts="Control+Enter" className="grow-2 whitespace-nowrap md:min-w-56 md:grow-0">
        {online ? 'บันทึกแล้วทำต่อ' : 'รอเชื่อมต่อ'}
        {online && (
          <span aria-hidden="true" className="ml-2 hidden mouse:inline">
            <Key>Ctrl Enter</Key>
          </span>
        )}
      </Button>
    </ActionBar>
  )
}
