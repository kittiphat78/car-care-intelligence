import { Skeleton } from '@/components/ui/Skeleton'
import { Yard, type ParkedCar } from '@/components/shop/Yard'
import type { Record as AppRecord } from '@/types'
import { jobsText } from '../logic'

/** The cars of a list as they stand in the yard: oldest first */
export const toParked = (records: readonly AppRecord[]): ParkedCar[] =>
  [...records].reverse().map((r) => ({ id: r.id, plate: r.plate, type: r.services?.[0], due: r.payment_status === 'unpaid' }))

/** Phones: the cars of the day in the yard, and the same in one line of words */
export function YardToday({ cars, records, loading, onOpen }: { cars: readonly ParkedCar[]; records: readonly AppRecord[] | null; loading?: boolean; onOpen?: (id: string) => void }) {
  const due = cars.filter((c) => c.due).length
  const polishCount = records?.filter((r) => r.type === 'polish').length ?? 0
  return (
    <>
      <Yard cars={cars} onOpen={onOpen} />
      <div className="flex min-h-[1lh] flex-wrap items-center justify-between gap-x-3 pt-3 text-body text-on-floor-2">
        {records ? <p>{jobsText({ washCount: records.length - polishCount, polishCount })}</p> : loading && <Skeleton className="h-[0.8lh] w-36" />}
        {due > 0 && (
          <p className="flex items-center gap-1.5 text-on-floor">
            <span aria-hidden="true" className="size-3 rounded-[3px] bg-car-due" />
            ยังค้าง {due} คัน
          </p>
        )}
      </div>
    </>
  )
}
