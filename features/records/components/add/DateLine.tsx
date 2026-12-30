'use client'

import type { KeyboardEvent, MouseEvent } from 'react'
import { cn } from '@/lib/cn'
import { addDays, formatBangkok, startOfBangkokDay } from '@/lib/time/bangkok'
import { Icon } from '@/components/ui/Icon'
import { dayName } from '@/features/dashboard/logic'

// The day the record belongs to: one quiet line, because it is today nearly every time.
// Another day opens the calendar of the phone or the browser.

const ITEM = 'focus-ring inline-flex min-h-12 items-center gap-1 rounded-md px-3 text-body whitespace-nowrap'
const REST = 'text-on-wall-2 hover:bg-wall-deep md:hover:bg-shop-field'
const CHOSEN = 'font-semibold text-on-wall underline decoration-2 underline-offset-6'

/** The calendar, also with a mouse or the keyboard (on phones a tap on the box opens it by itself) */
function openCalendar(e: MouseEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>) {
  try {
    e.currentTarget.showPicker()
  } catch {
    // An older browser: the day can still be typed
  }
}

export function DateLine({ id, value, onChange, today }: { id: string; value: string; onChange: (day: string) => void; today: string }) {
  const yesterday = addDays(today, -1)
  const other = value !== today && value !== yesterday
  return (
    <div role="group" aria-label="วันที่ทำรายการ" className="-mx-[min(0.75rem,20px)] flex flex-wrap">
      <button type="button" aria-pressed={value === today} onClick={() => onChange(today)} className={cn(ITEM, value === today ? CHOSEN : REST)}>
        วันนี้ {formatBangkok(startOfBangkokDay(today), { day: 'numeric', month: 'short' })}
      </button>
      <button type="button" aria-pressed={value === yesterday} onClick={() => onChange(yesterday)} className={cn(ITEM, value === yesterday ? CHOSEN : REST)}>
        เมื่อวาน
      </button>
      <span className={cn(ITEM, 'relative has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-focus', other ? CHOSEN : REST)}>
        <Icon name="calendar" />
        <span aria-hidden="true">{other ? dayName(value, value.slice(0, 4) !== today.slice(0, 4)) : 'เลือกวัน'}</span>
        <input
          id={id}
          type="date"
          aria-label="เลือกวัน"
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={openCalendar}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            openCalendar(e)
          }}
          className="absolute inset-0 size-full cursor-pointer text-body-lg opacity-0"
        />
      </span>
    </div>
  )
}
