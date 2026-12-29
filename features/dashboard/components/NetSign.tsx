'use client'

import { useId } from 'react'
import { CountUp, formatBaht } from '@/components/ui/CountUp'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import type { DashboardStats } from '../logic'
import { PartError } from './PartError'

// Net cash today, the largest thing on the page: painted on the shop's sign on phones, against
// the sky from 700px. A day that paid out more than it took in says so in words.

// The size follows the width of the phone, so large text still fits the sign
const FIGURE = 'text-[length:min(3.5rem,16vw)] leading-[1.14] font-semibold md:text-[4.5rem]/20 lg:text-[3.75rem]/18 xl:text-[4rem]/19 2xl:text-[4.75rem]/21 3xl:text-[5.5rem]/25'
// ฿1,250,000 and longer: smaller, on a line of the same height
const LONG_FIGURE = 'text-[length:min(2.75rem,12vw)] leading-[1.45] font-semibold md:text-[3.5rem]/20 lg:text-[3rem]/18 xl:text-[3.25rem]/19 2xl:text-[4rem]/21 3xl:text-[4.75rem]/25'

export interface NetSignProps {
  /** null while loading */
  stats: DashboardStats | null
  error?: string
  onRetry?: () => void
  retrying?: boolean
}

export function NetSign({ stats, error, onRetry, retrying }: NetSignProps) {
  const id = useId()
  const net = stats?.netProfit ?? 0
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'relative z-2 max-md:[--sk:var(--color-sk-sign)] md:[--sk:var(--color-sk-air)]',
        'max-md:mx-5 max-md:mt-1 max-md:rounded-md max-md:bg-sign max-md:px-4 max-md:py-2 max-md:text-on-sign max-md:ring-3 max-md:ring-wall-deep max-md:[--color-focus-ring:var(--color-on-sign)]',
        // The two irons it hangs from
        'max-md:before:absolute max-md:before:-top-3 max-md:before:left-8 max-md:before:h-2.5 max-md:before:w-1 max-md:before:bg-wall-deep',
        'max-md:after:absolute max-md:after:-top-3 max-md:after:right-8 max-md:after:h-2.5 max-md:after:w-1 max-md:after:bg-wall-deep',
        'md:px-(--page-gutter) md:pt-1 lg:w-[46%]',
      )}
    >
      <h2 id={id} className="text-body text-on-sign-2 md:text-body-lg md:text-text">
        เงินสดสุทธิวันนี้
      </h2>
      {error ? (
        <PartError title="โหลดยอดวันนี้ไม่สำเร็จ" message={error} onRetry={onRetry} retrying={retrying} className="pt-1 pb-2 lg:max-w-72" />
      ) : !stats ? (
        <div aria-busy="true">
          <div className={FIGURE}>
            <Skeleton className="my-[0.1lh] h-[0.8lh] w-48 max-w-full md:w-72" />
          </div>
          <div className="text-body">
            <Skeleton className="my-[0.1lh] h-[0.8lh] w-56 max-w-full" />
          </div>
        </div>
      ) : (
        <>
          <p className={cn('w-fit', formatBaht(net).length > 9 ? LONG_FIGURE : FIGURE)}>
            <CountUp value={net} openingMs={1200} />
          </p>
          <p className="flex flex-wrap gap-x-4 text-body text-on-sign-2 md:gap-x-5 md:text-text">
            {net < 0 && <strong className="basis-full font-semibold text-on-sign md:text-text">จ่ายมากกว่ารับ {formatBaht(-net)}</strong>}{' '}
            {/* The two amounts it is made of. Cars not paid yet are in รายรับรวม, not in here (QA DEF-06) */}
            <span>รับเงินแล้ว {formatBaht(stats.todayPaid)}</span> <span>รายจ่าย {formatBaht(stats.todayExpense)}</span>
          </p>
        </>
      )}
    </section>
  )
}
