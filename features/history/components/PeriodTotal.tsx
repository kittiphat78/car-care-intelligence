import { useId } from 'react'
import { CountUp, formatBaht } from '@/components/ui/CountUp'
import { Icon } from '@/components/ui/Icon'
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import type { Result } from '@/lib/result'
import type { Expense, Record as AppRecord } from '@/types'
import { expenseSummary, incomeSummary, periodLabel, type HistoryFilters } from '../logic'

/**
 * What the month (or the year) brought in or cost, whatever is searched for. On the green wall
 * of a phone, and at the top of the list card from 700px: `on` says which, and each is hidden
 * on the other's screens.
 */
export function PeriodTotal({ on, filters, records, expenses }: { on: 'wall' | 'card'; filters: Pick<HistoryFilters, 'tab' | 'year' | 'month'>; records?: Result<AppRecord[]>; expenses?: Result<Expense[]> }) {
  const id = useId()
  const income = filters.tab === 'income'
  const side = income ? records : expenses
  const wall = on === 'wall'
  // Never wider than a phone, whatever size its text is set to
  const figure = wall ? 'text-[length:min(2.75rem,14vw)] leading-[1.18] font-semibold' : 'text-total'
  const line = cn('flex flex-wrap gap-x-4', wall ? 'text-body text-on-wall-2' : 'text-body text-text-secondary')
  return (
    <section aria-labelledby={id} className={cn(!wall && 'min-w-0 max-md:hidden md:basis-full lg:flex-1 lg:basis-40')}>
      <h2 id={id} className="sr-only">
        {income ? 'รายรับรวม' : 'รายจ่ายรวม'} {periodLabel(filters)}
      </h2>
      {!side ? (
        // Line for line the size of what comes
        <SkeletonGroup>
          <div className={figure}>
            <Skeleton className="my-[0.1lh] h-[0.8lh] w-44" />
          </div>
          <div className="text-body">
            <Skeleton className="my-[0.1lh] h-[0.8lh] w-56 max-w-full" />
          </div>
        </SkeletonGroup>
      ) : !side.ok ? (
        <p className={figure}>—</p>
      ) : income && records?.ok ? (
        <Income {...incomeSummary(records.data, filters.month)} figure={figure} line={line} due={wall ? 'text-on-wall-due' : 'text-unpaid'} />
      ) : expenses?.ok ? (
        <Spent {...expenseSummary(expenses.data, filters.month)} figure={figure} line={line} />
      ) : null}
    </section>
  )
}

function Income({ total, washCount, washTotal, polishCount, polishTotal, unpaidTotal, figure, line, due }: ReturnType<typeof incomeSummary> & { figure: string; line: string; due: string }) {
  return (
    <>
      <p className={figure}>
        <CountUp key="income" value={total} />
      </p>
      <p className={line}>
        {washCount > 0 && (
          <span>
            ล้าง {washCount.toLocaleString('en-US')} คัน {formatBaht(washTotal)}
          </span>
        )}{' '}
        {polishCount > 0 && (
          <span>
            ขัด {polishCount.toLocaleString('en-US')} คัน {formatBaht(polishTotal)}
          </span>
        )}{' '}
        {unpaidTotal > 0 && (
          <span className={cn('inline-flex items-center gap-1 font-semibold', due)}>
            <Icon name="clock" size="sm" />
            ยังค้าง {formatBaht(unpaidTotal)}
          </span>
        )}
      </p>
    </>
  )
}

function Spent({ total, count, figure, line }: ReturnType<typeof expenseSummary> & { figure: string; line: string }) {
  return (
    <>
      <p className={figure}>
        <CountUp key="expense" value={-total} />
      </p>
      <p className={line}>{count.toLocaleString('en-US')} รายการ</p>
    </>
  )
}
