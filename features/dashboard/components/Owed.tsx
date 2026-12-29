'use client'

import type { ReactNode } from 'react'
import { AppLink } from '@/components/ui/AppLink'
import { CountUp } from '@/components/ui/CountUp'
import { Icon } from '@/components/ui/Icon'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import type { DebtSummary } from '../logic'
import { PartError } from './PartError'

// What customers still owe: the one place on this page that says it. All of it opens
// ค้างชำระ. With nothing owed it says so and leads nowhere.

export interface OwedProps {
  /** null while loading */
  debt: DebtSummary | null
  error?: string
  onRetry?: () => void
  retrying?: boolean
}

const FAILED = 'โหลดยอดค้างชำระไม่สำเร็จ'
const who = (debt: DebtSummary) => `${debt.customers} ราย ${debt.cars} คัน`

/** The whole thing is a link once it is loaded, a plain box of the same size before that */
function Box({ loading, className, children }: { loading: boolean; className: string; children: ReactNode }) {
  if (!loading)
    return (
      <AppLink href="/debts" className={cn('focus-ring press', className)}>
        {children}
      </AppLink>
    )
  return (
    <div aria-busy="true" className={className}>
      <span className="sr-only">กำลังโหลดยอดค้างชำระ</span>
      {children}
    </div>
  )
}

/** Phones: a strip across the page, under the yard */
export function OweStrip({ debt, error, onRetry, retrying }: OwedProps) {
  if (error)
    return (
      <div className="bg-warning-subtle px-5 py-4 text-text">
        <PartError title={FAILED} message={error} onRetry={onRetry} retrying={retrying} />
      </div>
    )
  if (debt && debt.total <= 0) return <p className="bg-surface-2 p-5 text-body text-text-secondary">ไม่มียอดค้าง</p>
  return (
    <Box loading={!debt} className="relative flex min-h-17 flex-wrap items-center gap-x-3 bg-warning-subtle py-2 pr-12 pl-5 text-warning-text [--focus-ring-offset:-3px] [--sk:var(--color-sk-owe)]">
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-md bg-count text-on-count">
        <Icon name="clock" />
      </span>{' '}
      <span className="grid min-w-24 flex-1 grid-cols-1">
        <span className="text-subheading">ค้างชำระ</span>{' '}
        <span className="text-body leading-snug text-text-secondary">{debt ? who(debt) : <Skeleton className="my-[0.1lh] h-[0.8lh] w-20" />}</span>
      </span>{' '}
      {debt ? <CountUp value={debt.total} className="ml-auto text-heading" /> : <Skeleton className="ml-auto h-6 w-22" />}
      <Icon name="chevron-right" className="absolute top-1/2 right-4 -translate-y-1/2" />
    </Box>
  )
}

/** From 700px: a sign by the road */
export function OweSign({ debt, error, onRetry, retrying }: OwedProps) {
  if (error)
    return (
      // Wider than the sign, to the left: the reason must not be taller than the sky
      <div className="rounded-lg bg-surface px-4 py-3 text-text lg:-ml-16 xl:-ml-13">
        <PartError title={FAILED} message={error} onRetry={onRetry} retrying={retrying} />
      </div>
    )
  if (debt && debt.total <= 0)
    return (
      <p className="grid grid-cols-1 rounded-lg bg-surface px-4 py-3 text-body leading-snug text-text">
        <span>ค้างชำระ</span> <span className="text-title-lg">฿0</span> <span>ไม่มียอดค้าง</span>
      </p>
    )
  return (
    <Box loading={!debt} className="relative grid grid-cols-1 rounded-lg bg-post py-3 pr-10 pl-4 text-body leading-snug text-on-post [--sk:var(--color-sk-post)]">
      <span>ค้างชำระ</span> {debt ? <CountUp value={debt.total} className="w-fit text-title-lg" /> : <Skeleton className="my-1 h-7 w-24" />}{' '}
      <span>{debt ? who(debt) : <Skeleton className="my-[0.1lh] h-[0.8lh] w-20" />}</span>
      <Icon name="chevron-right" className="absolute top-1/2 right-4 -translate-y-1/2" />
    </Box>
  )
}
