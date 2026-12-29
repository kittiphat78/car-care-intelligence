'use client'

import { useId, useState } from 'react'
import { AppLink } from '@/components/ui/AppLink'
import { Button, buttonClassName } from '@/components/ui/Button'
import { CountUp } from '@/components/ui/CountUp'
import { Icon } from '@/components/ui/Icon'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/patterns/EmptyState'
import { IncomeRow } from '@/features/records/components/RecordRow'
import type { ShownRecord } from '@/features/records/outbox'
import { cn } from '@/lib/cn'
import { WIDE, useLayouts } from '@/lib/use-media-query'
import type { Record as AppRecord } from '@/types'
import { changeText, jobsText, type DashboardStats } from '../logic'
import { PartError } from './PartError'

/** Phones show the newest cars first and the rest on request; wide screens have room for the day */
const FIRST_ROWS = 5

export interface TodayListProps {
  /** Newest first; null while loading */
  records: readonly ShownRecord[] | null
  /** null while loading or when today's figures failed */
  stats: DashboardStats | null
  error?: string
  onRetry?: () => void
  retrying?: boolean
  /** Request id of the car saved a moment ago */
  highlight?: string | null
  onOpen?: (record: AppRecord) => void
}

export function TodayList({ records, stats, error, onRetry, retrying, highlight, onOpen = () => {} }: TodayListProps) {
  const id = useId()
  const listId = useId()
  const [all, setAll] = useState(false)
  const { wide } = useLayouts(WIDE)
  const change = stats && changeText(stats)
  const loading = !records && !error

  return (
    <section aria-labelledby={id}>
      <header className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 md:min-h-0 md:items-start">
        <div className="min-w-0">
          <h2 id={id} className="text-heading md:text-subheading">
            รายการวันนี้
          </h2>
          {/* On phones the yard says it */}
          <div className="text-caption text-text-secondary max-md:hidden">{stats ? jobsText(stats) : loading && <Skeleton className="my-[0.1lh] h-[0.8lh] w-28" />}</div>
        </div>
        <div className="ml-auto grid grid-cols-1 justify-items-end">
          {stats ? (
            <>
              <CountUp value={stats.todayTotalIncome} className="text-heading" />
              <span className="text-caption text-text-tertiary">
                <span className={cn(change && 'md:sr-only')}>รายรับรวม </span>
                {change}
              </span>
            </>
          ) : (
            loading && (
              <>
                <div className="text-heading">
                  <Skeleton className="my-[0.1lh] h-[0.8lh] w-20" />
                </div>
                <div className="text-caption">
                  <Skeleton className="my-[0.1lh] h-[0.8lh] w-28" />
                </div>
              </>
            )
          )}
        </div>
      </header>

      {error ? (
        <PartError message={error} onRetry={onRetry} retrying={retrying} className="pt-4 pb-2" />
      ) : !records ? (
        <SkeletonGroup className="mt-2 grid grid-cols-1 divide-y divide-border md:mt-3">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </SkeletonGroup>
      ) : records.length === 0 ? (
        <EmptyState
          title="ยังไม่มีงานวันนี้"
          // On phones the empty yard is right above
          artClassName="max-md:hidden"
          className="max-md:pt-6 max-md:pb-2"
          action={
            <AppLink href="/add" className={buttonClassName({})}>
              <Icon name="plus" />
              บันทึกคันแรก
            </AppLink>
          }
        />
      ) : (
        <>
          <ul id={listId} className="mt-2 [--row-bleed:20px] md:mt-3">
            {(wide || all ? records : records.slice(0, FIRST_ROWS)).map((r, i) => (
              <li key={r.id} className={cn('border-t border-border first:border-t-0', i >= FIRST_ROWS && !all && 'max-md:hidden')}>
                <IncomeRow record={r} highlight={!!highlight && r.client_request_id === highlight} onOpen={onOpen} />
              </li>
            ))}
          </ul>
          {records.length > FIRST_ROWS && (
            <Button variant="ghost" fullWidth onClick={() => setAll((v) => !v)} aria-expanded={all} aria-controls={listId} className="md:hidden">
              {all ? 'แสดงน้อยลง' : `ดูทั้งหมด (${records.length})`}
            </Button>
          )}
        </>
      )}
    </section>
  )
}
