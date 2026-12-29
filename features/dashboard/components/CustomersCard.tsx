'use client'

import { memo, useId, useMemo, useState } from 'react'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { CountUp, formatBaht } from '@/components/ui/CountUp'
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { periodLabel, topCustomers, type CustomerBreakdownItem, type CustomerPeriodKey, type CustomerShare } from '../logic'
import { PartError } from './PartError'

// Whose cars the income came from. The line above the names says which days and how much in
// all; the names below add up to exactly that, and their shares to 100%.

const PERIODS: ReadonlyArray<{ value: CustomerPeriodKey; label: string }> = [
  { value: 'week', label: 'สัปดาห์' },
  { value: 'month', label: 'เดือน' },
  { value: 'year', label: 'ปี' },
]

export interface CustomersCardProps {
  today: string
  /** null while loading */
  items: CustomerBreakdownItem[] | null
  error?: string
  onRetry?: () => void
  retrying?: boolean
}

export const CustomersCard = memo(function CustomersCard({ today, items, error, onRetry, retrying }: CustomersCardProps) {
  const id = useId()
  const [period, setPeriod] = useState<CustomerPeriodKey>('month')
  const rows = useMemo(() => (items ? topCustomers(items, period) : null), [items, period])
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-heading md:text-subheading">
        รายรับตามลูกค้า
      </h2>
      <ChoiceGroup variant="segment" label="ช่วงเวลา" value={period} onChange={(v) => v && setPeriod(v)} options={PERIODS} className="mt-2 md:mt-3" />
      {error ? (
        <PartError message={error} onRetry={onRetry} retrying={retrying} className="pt-4" />
      ) : !rows ? (
        <SkeletonGroup className="mt-3 md:mt-2">
          <div className="flex items-baseline justify-between border-b border-border pb-2 text-heading">
            <Skeleton className="h-[0.7lh] w-24" />
            <Skeleton className="h-[0.7lh] w-28" />
          </div>
          {[0, 1, 2, 3].map((i) => (
            <Row key={i} />
          ))}
        </SkeletonGroup>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-body text-text-secondary">ยังไม่มีรายรับในช่วงนี้</p>
      ) : (
        <>
          <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 border-b border-border pb-2 text-body text-text-secondary md:mt-2">
            <span>{periodLabel(period, today)}</span>{' '}
            <span className="ml-auto">
              รวม <CountUp value={rows.reduce((sum, r) => sum + r.total, 0)} className="ml-1 text-heading text-text xl:max-2xl:text-subheading" />
            </span>
          </p>
          <ul aria-label="รายรับแยกตามลูกค้า">
            {rows.map((r) => (
              <li key={r.name}>
                <Row share={r} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
})

/** Name and amount, a bar for the share, then what was done. Without a share: its placeholder */
function Row({ share: r }: { share?: CustomerShare }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-3 md:gap-y-0.5 md:pt-2 md:pb-0">
      <span className="text-body-lg wrap-anywhere text-text md:text-body">{r ? r.name : <Skeleton className="my-[0.1lh] h-[0.8lh] w-28 max-w-full" />}</span>{' '}
      <span className="text-subheading text-text md:text-body md:font-semibold">{r ? formatBaht(r.total) : <Skeleton className="my-[0.1lh] h-[0.8lh] w-16" />}</span>{' '}
      <span aria-hidden="true" className="col-span-2 h-2 rounded-[2px] bg-track md:mt-0.5 md:h-1">
        {r && <span style={{ width: `${Math.max(1, r.percent)}%` }} className={cn('block h-full rounded-[2px]', r.group ? 'bg-bar' : 'bg-primary')} />}
      </span>
      <span className="flex flex-wrap gap-x-1 text-caption text-text-secondary">
        {r ? (
          <>
            {r.washCount > 0 && (
              <span className="whitespace-nowrap">
                ล้าง {r.washCount} คัน {formatBaht(r.washAmount)}
              </span>
            )}{' '}
            {r.polishCount > 0 && (
              <span className="whitespace-nowrap">
                ขัด {r.polishCount} คัน {formatBaht(r.polishAmount)}
              </span>
            )}
          </>
        ) : (
          <Skeleton className="my-[0.1lh] h-[0.8lh] w-32" />
        )}
      </span>{' '}
      <span className="text-right text-caption text-text-secondary">{r && `${r.percent}%`}</span>
    </div>
  )
}
