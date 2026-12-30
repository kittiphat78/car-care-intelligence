'use client'

import { useLayoutEffect, useRef } from 'react'
import { cn } from '@/lib/cn'

// An amount that counts up when its page opens, and moves from the old amount to the new one
// when it changes. It starts fast and slows down into place.
//
// The server sends the real amount, and a few lines in the <head> (count-start.ts) count it up
// from the first frame, before this component wakes up and takes it over. This runs on devices
// with reduced motion too: digits change in place, nothing travels, and the owner asked for it
// everywhere.
//
// Nothing here measures the page: a page opens with a dozen amounts, and one that asks for a
// width after another has written its digits makes the browser lay out the whole page again
// (0.13 s of a tap on a slow phone). Room for the final amount comes from the stylesheet
// (data-room in globals.css).

const OPENING_MS = 900
const CHANGE_MS = 700

const easeOut = (p: number) => 1 - (1 - p) ** 4

/** ฿1,250, and −฿470 for a loss */
export const formatBaht = (n: number) => `${n < 0 ? '−' : ''}฿${Math.abs(n).toLocaleString('en-US')}`

/** Phone and wide layouts are both in the page; one of them is not on this screen */
const onScreen = (el: HTMLElement) => (el.checkVisibility ? el.checkVisibility() : el.offsetWidth > 0)

export function CountUp({ value, openingMs = OPENING_MS, className }: { value: number; openingMs?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  /** The amount on screen now; null before the first one */
  const shown = useRef<number | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const opening = shown.current === null
    /** When the script in the head started it; "soon" and no script at all are not a time yet */
    const since = Number(el.dataset.live || NaN)
    let start = opening && since >= 0 ? since : null
    const from = shown.current ?? 0
    el.dataset.live = ''

    const draw = (n: number) => {
      shown.current = n
      el.textContent = formatBaht(n)
    }
    if (from === value || !onScreen(el)) {
      draw(value)
      return
    }
    const at = (now: number) => {
      const p = start === null ? 0 : Math.min(1, Math.max(0, (now - start) / (opening ? openingMs : CHANGE_MS)))
      draw(Math.round(from + (value - from) * easeOut(p)))
      return p
    }
    at(performance.now())
    const step = (now: number) => {
      start ??= now
      if (at(now) < 1) frame = requestAnimationFrame(step)
    }
    let frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, openingMs])

  return (
    // The digits on screen may be ahead of the ones the server sent: that is the count, not an error
    <span ref={ref} data-count={value} data-room={formatBaht(value)} data-ms={openingMs} suppressHydrationWarning className={cn('inline-block whitespace-nowrap tabular-nums', className)}>
      {formatBaht(value)}
    </span>
  )
}
