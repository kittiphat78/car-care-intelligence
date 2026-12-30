'use client'

import { useState, type ChangeEvent } from 'react'
import { bangkokToday, daysBetween, formatBangkok, startOfBangkokDay } from '@/lib/time/bangkok'
import { Icon } from '@/components/ui/Icon'
import { TextInput } from '@/components/ui/TextInput'

// What the money boxes, the dates and the search box have in common on every page.

// ── Money ───────────────────────────────────────────────────────────────

/** Digits only, no leading zeros beyond one ("007" → "7") */
export function toDigits(input: string): string {
  const digits = input.replace(/\D/g, '')
  return digits.replace(/^0+(?=\d)/, '')
}

/** Whole baht: up to 9 digits (999,999,999) */
const MAX_BAHT_DIGITS = 9

/**
 * What the money box keeps: digits and, if typed, one decimal point with up to two
 * decimals ("1,500.00" → "1500.00"). The point stays, so "1500.00" can never become
 * 150000 (QA DEF-01); the form then checks that the amount is whole baht.
 */
export function toMoney(input: string): string {
  const clean = input.replace(/[^\d.]/g, '')
  const dot = clean.indexOf('.')
  const whole = toDigits(dot < 0 ? clean : clean.slice(0, dot)).slice(0, MAX_BAHT_DIGITS)
  if (dot < 0) return whole
  return `${whole || '0'}.${clean.slice(dot + 1).replace(/\./g, '').slice(0, 2)}`
}

export function formatThousands(digits: string): string {
  return digits ? Number(digits).toLocaleString('en-US', { maximumFractionDigits: 2 }) : ''
}

/** Props of an <input> that holds an amount: digits only, thousands separators while not editing */
export function useMoneyInput(value: string, onChange: (value: string) => void) {
  const [focused, setFocused] = useState(false)
  return {
    // Separators only while not editing, so the caret never jumps
    value: focused ? value : formatThousands(value),
    onChange: (e: ChangeEvent<HTMLInputElement>) => onChange(toMoney(e.target.value)),
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    inputMode: 'numeric',
    autoComplete: 'off',
    enterKeyHint: 'next',
    // 9 digits, a point and 2 decimals; typed commas are dropped by toMoney
    maxLength: MAX_BAHT_DIGITS + 3,
  } as const
}

// ── Date and time ───────────────────────────────────────────────────────────

/** "14 ต.ค. 2569" (Buddhist year, Bangkok) */
export function thaiDate(day: string): string {
  return formatBangkok(startOfBangkokDay(day), { day: 'numeric', month: 'short', year: 'numeric' })
}

export type DayKind = 'today' | 'past' | 'future'

export function dayKind(day: string, today: string = bangkokToday()): DayKind {
  const diff = daysBetween(today, day)
  return diff === 0 ? 'today' : diff < 0 ? 'past' : 'future'
}

/** "15:15 น.": the box may show the browser's 12-hour clock ("03:15 PM", QA DEF-07) */
export const thaiTime = (time: string) => `${time} น.`

/** How many of the names used last stand ready to tap */
export const QUICK_PICK_COUNT = 3

// ── Search ──────────────────────────────────────────────────────────────

export function SearchField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string
  /** Accessible name; the field shows only a placeholder and an icon */
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <TextInput
      id={id}
      type="search"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      enterKeyHint="search"
      autoComplete="off"
      placeholder={placeholder}
      // It has its own clear button: Chrome and Safari drew a second × beside it (QA DEF-09)
      inputClassName="[&::-webkit-search-cancel-button]:appearance-none"
      prefix={<Icon name="search" />}
      suffix={
        value ? (
          <button type="button" aria-label="ล้างคำค้นหา" onClick={() => onChange('')} className="focus-ring -my-px -mr-2 grid size-12 place-items-center rounded-md text-text-secondary">
            <Icon name="x" />
          </button>
        ) : undefined
      }
    />
  )
}
