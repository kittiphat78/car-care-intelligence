import { CountUp } from '@/components/ui/CountUp'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'

/** Phones: what is owed in all, on the green wall. `totals` is undefined while it loads and null when it failed */
export function WallTotal({ totals }: { totals: { total: number; customers: number; cars: number } | null | undefined }) {
  return (
    <div className="md:hidden">
      {/* Never wider than a phone, whatever size its text is set to */}
      <div className={cn('text-[length:min(2.75rem,14vw)] leading-[1.18] font-semibold', totals && totals.total > 0 && 'text-on-wall-due')}>
        {totals === undefined ? (
          <Skeleton className="my-[0.1lh] h-[0.8lh] w-44" />
        ) : totals === null ? (
          '—'
        ) : (
          <>
            <span className="sr-only">ค้างชำระทั้งหมด </span>
            <CountUp value={totals.total} />
          </>
        )}
      </div>
      {totals === undefined ? (
        <div className="text-body">
          <Skeleton className="my-[0.1lh] h-[0.8lh] w-24" />
        </div>
      ) : (
        !!totals?.customers && (
          <p className="text-body text-on-wall-2">
            {totals.customers} ราย {totals.cars} คัน
          </p>
        )
      )}
    </div>
  )
}
