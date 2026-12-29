'use client'

import type { CSSProperties, MouseEvent } from 'react'
import { cn } from '@/lib/cn'
import { gridLines, type ChartDay } from '../logic'

// Income of each day as a bar, expenses as a narrow outlined bar standing in front of it. Boxes
// the browser lays out by itself: the chart is there with the page and follows any width, with
// no library to load. The line above it says the totals, and "ดูเป็นตาราง" every day in numbers,
// so nothing depends on reading the bars.
//
// Colours come from the part of the page it stands on (--chart-*, set by MoneyCard).

const amount = (v: number) => v.toLocaleString('en-US')

export function MoneyChart({ data, picked, onPick, label }: { data: readonly ChartDay[]; picked: number | null; onPick: (index: number) => void; label: string }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.income, d.expense)))
  const lines = gridLines(max)
  const month = data.length > 7
  const chosen = picked ?? data.length - 1
  /** 8px stay free above the tallest bar */
  const height = (v: number) => `calc((100% - 0.5rem) * ${v / max})`
  // Room for the longest amount beside the bars
  const gutter = { '--gutter': (lines.length ? amount(lines[lines.length - 1]).length : 0) > 5 ? '3.5rem' : '2.75rem' } as CSSProperties

  // A tap anywhere above a day reads that day, also between the bars
  function pick(e: MouseEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const index = Math.floor(((e.clientX - box.left) / box.width) * data.length)
    onPick(Math.min(data.length - 1, Math.max(0, index)))
  }

  return (
    <div role="img" aria-label={label} style={gutter} className="@container text-caption text-(--chart-label) select-none">
      <div className="relative h-40 [@media(width>=62.5rem)_and_(height<48.75rem)]:h-33">
        {lines.map((v) => (
          <div key={v} style={{ bottom: height(v) }} className="absolute inset-x-0 flex translate-y-1/2 items-center">
            <span className="w-(--gutter) shrink-0 pr-2 text-right">{amount(v)}</span>
            <span className="flex-1 border-t border-(--chart-line)" />
          </div>
        ))}
        <div onClick={pick} className="absolute inset-y-0 right-0 left-(--gutter) flex cursor-pointer">
          {data.map((d, i) => (
            <span key={d.day} className="relative flex-1">
              {d.income > 0 && (
                <span
                  style={{ height: height(d.income) }}
                  className={cn('absolute bottom-0 left-1/2 w-[min(36px,72%)] -translate-x-1/2', month ? 'rounded-[1.5px]' : 'rounded-[3px]', i === chosen ? 'bg-primary' : 'bg-(--chart-bar)')}
                />
              )}
              {d.expense > 0 && (
                <span
                  style={{ height: height(d.expense) }}
                  className={cn(
                    'absolute bottom-0 left-1/2 w-[calc(min(14.4px,28.8%)+1.5px)] -translate-x-1/2 border-[1.5px] border-text-secondary bg-(--chart-paper)',
                    month ? 'rounded-[1px]' : 'rounded-[3px]',
                  )}
                />
              )}
            </span>
          ))}
        </div>
        <span className="absolute right-0 bottom-0 left-(--gutter) border-t border-(--chart-label)" />
      </div>
      <div className="mt-1 flex pl-(--gutter)">
        {data.map((d, i) => (
          <span
            key={d.day}
            className={cn(
              'min-w-0 flex-1',
              // 7 days: "พฤ. 24", on two lines when the text is large, and then every other day.
              // 30 days: every fifth number, wider than its bar; the last one stays inside the chart
              month ? cn('flex whitespace-nowrap', i === data.length - 1 ? 'justify-end' : 'justify-center') : '-mx-1 text-center @max-[15rem]:even:invisible',
              i === chosen && 'font-semibold text-text',
            )}
          >
            {d.label}
          </span>
        ))}
      </div>
    </div>
  )
}
