'use client'

import { memo, useId, useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { CountUp, formatBaht } from '@/components/ui/CountUp'
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { chartSummary, dayName, daysLabel, toChartData, type ChartMode, type CustomerTimePeriod, type DashboardStats, type DayTotal } from '../logic'
import { MoneyChart } from './MoneyChart'
import { PartError } from './PartError'

// Income of the month, then income and expenses day by day. On phones both stand on the pale
// green of the month block; from 700px they share a white card, with the chart on top.

/** null while loading, undefined when that part failed */
type Loaded<T> = T | null | undefined

export interface MoneyCardProps {
  today: string
  stats: Loaded<DashboardStats>
  week: Loaded<CustomerTimePeriod>
  month: Loaded<CustomerTimePeriod>
  customersMonth: Loaded<number>
  series: DayTotal[] | null
  seriesError?: string
  onRetry?: () => void
  retrying?: boolean
}

const jobs = (p: { washCount: number; polishCount: number }) => `ล้าง ${p.washCount} ขัด ${p.polishCount}`

export const MoneyCard = memo(function MoneyCard({ today, stats, week, month, customersMonth, series, seriesError, onRetry, retrying }: MoneyCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col',
        'max-md:[--chart-bar:var(--color-month-bar)] max-md:[--chart-label:var(--color-on-month-2)] max-md:[--chart-line:var(--color-month-line)] max-md:[--chart-paper:var(--color-month)]',
        'max-md:[--color-track:var(--color-month-track)] max-md:[--sk:var(--color-month-track)]',
        'md:[--chart-bar:var(--color-bar)] md:[--chart-label:var(--color-text-tertiary)] md:[--chart-line:var(--color-border)] md:[--chart-paper:var(--color-surface)]',
      )}
    >
      <MonthIncome stats={stats} week={week} month={month} customersMonth={customersMonth} />
      <DailyMoney today={today} series={series} error={seriesError} onRetry={onRetry} retrying={retrying} />
    </div>
  )
})

/** One amount: a block while loading, "—" when its part failed (the card it comes from says why) */
function Amount({ value, className }: { value: Loaded<number>; className?: string }) {
  if (value === null) return <Skeleton className={cn('my-[0.1lh] h-[0.8lh] w-20', className)} />
  if (value === undefined) return <span>—</span>
  return <CountUp value={value} />
}

function MonthIncome({ stats, week, month, customersMonth }: Pick<MoneyCardProps, 'stats' | 'week' | 'month' | 'customersMonth'>) {
  const id = useId()
  const failed = 'โหลดไม่สำเร็จ'
  // On phones one line each: name, amount, cars. With large text the cars go to a line below
  const line = 'max-md:flex max-md:flex-wrap max-md:items-baseline max-md:gap-x-3 max-md:border-t max-md:border-month-line max-md:py-2 text-body'
  const cars = 'text-right text-text-secondary max-md:min-w-24 md:text-left md:text-caption'
  return (
    <section aria-labelledby={id} className="md:order-2 md:mt-4 md:grid md:grid-cols-[1.5fr_1fr] md:gap-5 md:border-t md:border-border md:pt-4">
      <div>
        <h2 id={id} className="text-heading md:text-body md:font-normal md:text-text-secondary">
          รายรับเดือนนี้
        </h2>
        <div className="text-title-lg md:text-title">
          <Amount value={month && month.total} className="w-36" />
        </div>
        <div className="text-body text-text-secondary md:text-caption">
          {month ? `${jobs(month)}${customersMonth == null ? '' : ` ลูกค้า ${customersMonth.toLocaleString('en-US')} ราย`}` : month === undefined ? failed : <Skeleton className="my-[0.1lh] h-[0.8lh] w-44" />}
        </div>
      </div>
      <dl className="max-md:mt-3">
        {/* Weeks start on Monday */}
        <div className={line}>
          <dt className="mr-auto text-text-secondary">สัปดาห์นี้</dt>
          <dd className="font-semibold md:text-heading">
            <Amount value={week && week.total} />
          </dd>
          <dd className={cars}>{week ? jobs(week) : week === undefined ? failed : <Skeleton className="my-[0.1lh] ml-auto h-[0.8lh] w-16 md:ml-0" />}</dd>
        </div>
        {/* From 700px today's income stands at the top of the list beside it */}
        <div className={cn(line, 'md:hidden')}>
          <dt className="mr-auto text-text-secondary">วันนี้</dt>
          <dd className="font-semibold">
            <Amount value={stats && stats.todayTotalIncome} />
          </dd>
          <dd className={cars}>{stats ? jobs(stats) : stats === undefined ? failed : <Skeleton className="my-[0.1lh] ml-auto h-[0.8lh] w-16" />}</dd>
        </div>
      </dl>
    </section>
  )
}

const MODES: ReadonlyArray<{ value: ChartMode; label: string }> = [
  { value: 'week', label: '7 วัน' },
  { value: 'month', label: '30 วัน' },
]

const KEY = 'size-3 shrink-0 rounded-[3px]'

function DailyMoney({ today, series, error, onRetry, retrying }: { today: string; series: DayTotal[] | null; error?: string; onRetry?: () => void; retrying?: boolean }) {
  const id = useId()
  const [mode, setMode] = useState<ChartMode>('week')
  const [asTable, setAsTable] = useState(false)
  /** The day read alone; null = all days shown */
  const [picked, setPicked] = useState<number | null>(null)
  const data = useMemo(() => (series ? toChartData(series, mode, today) : []), [series, mode, today])
  const one = picked === null ? undefined : data[picked]
  const read = one ?? chartSummary(data)
  const days = mode === 'week' ? 7 : 30

  // At the end of the line above the chart where there is room for it, else under the chart
  // (phones, and the narrow column of a small notebook). It is there twice, so the order on
  // screen is the order of the keyboard on both
  const swap = (className: string) => (
    <Button variant="ghost" onClick={() => setAsTable((v) => !v)} className={cn('px-0!', className)}>
      {asTable ? 'ดูเป็นกราฟ' : 'ดูเป็นตาราง'}
    </Button>
  )

  return (
    <section aria-labelledby={id} className="max-md:pt-6 md:order-1">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 md:items-start">
        <div className="min-w-[min(100%,9rem)] flex-1">
          <h2 id={id} className="text-heading md:text-subheading">
            รายรับ-รายจ่าย
          </h2>
          {/* Which days: 30 of them reach into two months (QA DEF-12) */}
          <div className="text-caption text-text-secondary">
            {!series ? (
              !error && <Skeleton className="my-[0.1lh] h-[0.8lh] w-28" />
            ) : one ? (
              dayName(one.day, true)
            ) : (
              daysLabel(data[0].day, today)
            )}
          </div>
        </div>
        <ChoiceGroup
          variant="segment"
          label="ช่วงเวลาของกราฟ"
          value={mode}
          onChange={(v) => {
            if (!v) return
            setMode(v)
            setPicked(null)
          }}
          options={MODES}
          className="shrink-0 md:-mt-2"
        />
      </header>
      {error ? (
        <PartError title="โหลดกราฟไม่สำเร็จ" message={error} onRetry={onRetry} retrying={retrying} className="py-4" />
      ) : !series ? (
        // The same lines as below, so nothing moves when the days arrive (O-10)
        <SkeletonGroup>
          <div className="mt-3 mb-2 flex min-h-[1lh] items-center text-body md:mt-1 md:max-xl:min-h-12 xl:max-2xl:mt-3 2xl:min-h-12">
            <Skeleton className="h-[0.8lh] w-56 max-w-full" />
          </div>
          <div className="h-46 [@media(width>=62.5rem)_and_(height<48.75rem)]:h-39" />
          <div className="h-12 md:max-xl:hidden 2xl:hidden" />
        </SkeletonGroup>
      ) : (
        <>
          <div className="mt-3 mb-2 flex flex-wrap items-center gap-x-4 text-body text-text-secondary md:mt-1 xl:max-2xl:mt-3">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className={cn(KEY, 'bg-primary')} />
              <span>
                รายรับ <strong className="font-semibold text-text">{formatBaht(read.income)}</strong>
              </span>
            </span>{' '}
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className={cn(KEY, 'border-2 border-text-secondary bg-(--chart-paper)')} />
              <span>
                รายจ่าย <strong className="font-semibold text-text">{formatBaht(read.expense)}</strong>
              </span>
            </span>
            {swap('ml-auto max-md:hidden xl:max-2xl:hidden')}
          </div>
          {asTable ? (
            // On wide screens 30 days scroll inside the card, so the parts below stay in sight
            <div tabIndex={0} role="region" aria-label="ตารางรายรับและรายจ่าย" className="focus-ring overflow-x-auto rounded-sm md:max-h-50 md:overflow-y-auto">
              <table className="w-full text-body">
                <caption className="sr-only">
                  รายรับและรายจ่าย {days} วันล่าสุด
                </caption>
                <thead className="text-text-secondary">
                  <tr className="border-b border-(--chart-line)">
                    <th scope="col" className="py-2 text-left font-normal">
                      วัน
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      รายรับ
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      รายจ่าย
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...data].reverse().map((d) => (
                    <tr key={d.day} className="border-b border-(--chart-line)">
                      <th scope="row" className="py-2 text-left font-normal whitespace-nowrap">
                        {d.date}
                      </th>
                      <td className="py-2 text-right">{formatBaht(d.income)}</td>
                      <td className="py-2 text-right">{formatBaht(d.expense)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <MoneyChart data={data} picked={picked} onPick={(i) => setPicked((now) => (now === i ? null : i))} label={`รายรับและรายจ่าย ${days} วันล่าสุด`} />
          )}
          {swap('md:max-xl:hidden 2xl:hidden')}
        </>
      )}
    </section>
  )
}
