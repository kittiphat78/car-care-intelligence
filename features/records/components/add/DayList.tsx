'use client'

import { useId, type ReactNode } from 'react'
import { CountUp } from '@/components/ui/CountUp'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/patterns/EmptyState'
import { PartError } from '@/features/dashboard/components/PartError'
import { dayName } from '@/features/dashboard/logic'
import { addDays } from '@/lib/time/bangkok'
import type { Expense, Record as AppRecord } from '@/types'
import type { DayEntries } from '../../day'
import { useOutbox } from '../../outbox'
import { ExpenseRow, IncomeRow } from '../RecordRow'

/** What was recorded on the chosen day, beside the form (under it on a tablet held upright) */
export function DayList({
  kind,
  day,
  today,
  entries,
  wide,
  onOpen,
}: {
  kind: 'income' | 'expense'
  day: string
  today: string
  entries: DayEntries
  /** Phones have no room for the list: the lines are not drawn there */
  wide: boolean
  onOpen: (kind: 'income' | 'expense', row: AppRecord | Expense) => void
}) {
  const id = useId()
  const outbox = useOutbox()
  const justSaved = new Set(outbox.items.map((i) => i.requestId))
  const rows = kind === 'income' ? entries.records : entries.expenses
  const when = day === today ? 'วันนี้' : day === addDays(today, -1) ? 'เมื่อวาน' : ` ${dayName(day, day.slice(0, 4) !== today.slice(0, 4))}`
  const total = kind === 'income' ? entries.records?.reduce((sum, r) => sum + r.price, 0) : entries.expenses?.reduce((sum, e) => sum + e.amount, 0)

  let body: ReactNode
  if (!wide || (!rows && !entries.error))
    body = (
      <SkeletonGroup className="grid grid-cols-1 divide-y divide-border">
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
      </SkeletonGroup>
    )
  else if (!rows) body = <PartError message={entries.error} onRetry={entries.reload} retrying={entries.retrying} className="pt-3 pb-4" />
  else if (rows.length === 0) body = <EmptyState title={kind === 'income' ? 'ยังไม่มีรถเข้า' : 'ยังไม่มีรายจ่าย'} className="px-0 pt-6 pb-8" />
  else
    body = (
      <ul className="[--row-bleed:20px]">
        {rows.map((row) => (
          <li key={row.client_request_id ?? row.id} className="border-t border-border first:border-t-0">
            {kind === 'income' ? (
              <IncomeRow record={row as AppRecord} highlight={justSaved.has(row.client_request_id ?? '')} onOpen={(r) => onOpen('income', r)} />
            ) : (
              <ExpenseRow expense={row as Expense} onOpen={(e) => onOpen('expense', e)} />
            )}
          </li>
        ))}
      </ul>
    )

  return (
    // From 1000px it is exactly as tall as the form or the window allows, and scrolls inside
    <section aria-labelledby={id} className="relative z-1 mt-4 rounded-xl bg-surface shadow-elevation-1 max-md:hidden lg:-mt-5 lg:min-h-72">
      <div className="flex flex-col lg:absolute lg:inset-0">
        <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-1">
          <div className="min-w-0">
            <h2 id={id} className="text-subheading">
              {kind === 'income' ? 'รายการ' : 'รายจ่าย'}
              {when}
            </h2>
            <div className="text-caption text-text-secondary">{rows ? `${rows.length} ${kind === 'income' ? 'คัน' : 'รายการ'}` : !entries.error && <Skeleton className="my-[0.1lh] h-[0.8lh] w-12" />}</div>
          </div>
          {total !== undefined ? (
            <CountUp key={kind} value={total} className="text-heading" />
          ) : (
            !entries.error && (
              <div className="text-heading">
                <Skeleton className="my-[0.1lh] h-[0.8lh] w-20" />
              </div>
            )
          )}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2 [scrollbar-width:thin]">{body}</div>
      </div>
    </section>
  )
}
