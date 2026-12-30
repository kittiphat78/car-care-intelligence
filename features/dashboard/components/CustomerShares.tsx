import type { ReactNode } from 'react'
import { CountUp, formatBaht } from '@/components/ui/CountUp'
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import type { CustomerShare } from '../logic'

// Whose cars the income came from, on ภาพรวม and in ประวัติ. The line above the names says
// which days and how much in all; the names below add up to exactly that, their shares to 100%.

/** `rows`: null while loading */
export function CustomerShares({ label, rows, className }: { label: ReactNode; rows: readonly CustomerShare[] | null; className?: string }) {
  if (!rows)
    return (
      <SkeletonGroup className={className}>
        <div className="flex items-baseline justify-between border-b border-border pb-2 text-heading">
          <Skeleton className="h-[0.7lh] w-24" />
          <Skeleton className="h-[0.7lh] w-28" />
        </div>
        {[0, 1, 2, 3].map((i) => (
          <Row key={i} />
        ))}
      </SkeletonGroup>
    )
  return (
    <div className={className}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-border pb-2 text-body text-text-secondary">
        <span>{label}</span>{' '}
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
    </div>
  )
}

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
