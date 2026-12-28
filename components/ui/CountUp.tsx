'use client'

import { useLayoutEffect, useRef } from 'react'
import { cn } from '@/lib/cn'

// An amount that counts up when its page opens, and moves from the old amount to the new one
// when it changes. It starts fast and slows down into place.
//
// The real amount is in the page from the start: the server sends it, and globals.css keeps it
// blank for a moment so it is not seen before it counts. This runs on devices with reduced
// motion too: digits change in place, nothing travels, and the owner asked for it everywhere.

const OPENING_MS = 900
const CHANGE_MS = 700

const easeOut = (p: number) => 1 - (1 - p) ** 4

/** ฿1,250, and −฿470 for a loss */
export const formatBaht = (n: number) => `${n < 0 ? '−' : ''}฿${Math.abs(n).toLocaleString('en-US')}`

export function CountUp({ value, openingMs = OPENING_MS, className }: { value: number; openingMs?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  /** The amount on screen now; null before the first one */
  const shown = useRef<number | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const opening = shown.current === null
    // Still blank means the page has just opened. On a phone so slow that the amount already
    // stands there, leave it: starting again from 0 would look like a mistake.
    const from = shown.current ?? (getComputedStyle(el).visibility === 'hidden' ? 0 : value)
    el.dataset.live = ''
    shown.current = value
    // Nothing to do, or the part is not on this screen (phone and wide layouts)
    if (from === value || el.offsetWidth === 0) return

    const draw = (n: number) => {
      shown.current = n
      el.textContent = formatBaht(n)
    }
    // Room for the final amount, so nothing beside it moves
    el.style.minWidth = `${el.offsetWidth}px`
    draw(from)
    let start: number | null = null
    const step = (now: number) => {
      start ??= now
      const p = Math.min(1, (now - start) / (opening ? openingMs : CHANGE_MS))
      draw(Math.round(from + (value - from) * easeOut(p)))
      if (p < 1) frame = requestAnimationFrame(step)
      else el.style.minWidth = ''
    }
    let frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, openingMs])

  return (
    <span ref={ref} data-count="" className={cn('inline-block whitespace-nowrap tabular-nums', className)}>
      {formatBaht(value)}
    </span>
  )
}
