import { Skeleton, SkeletonGroup, SkeletonRow } from '@/components/ui/Skeleton'
import { HistoryFrame, SIDE_CARD } from '@/features/history/components/HistoryFrame'

// The page itself with plain blocks where the month goes, so nothing moves when it arrives
export default function HistoryLoading() {
  return (
    <HistoryFrame
      loading
      month={<Skeleton className="h-12 w-38 rounded-md md:bg-shop-field mouse:h-11" />}
      total={<Total figure="text-display" />}
      tools={
        <>
          <Skeleton className="h-12 flex-1 rounded-md md:bg-shop-field lg:max-w-105" />
          <Skeleton className="h-12 w-26 rounded-md md:bg-shop-field md:max-lg:w-12 lg:ml-auto mouse:h-11" />
          <Skeleton className="h-12 w-38 rounded-md max-md:hidden md:bg-shop-field mouse:h-11" />
        </>
      }
      head={
        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
          <div className="max-md:hidden md:basis-full lg:flex-1 lg:basis-auto">
            <Total figure="text-total" />
          </div>
          <Skeleton className="h-12 flex-1 rounded-lg lg:w-58 lg:flex-none mouse:h-11" />
          <Skeleton className="h-12 w-35 rounded-md md:hidden" />
        </div>
      }
      side={
        <div className={SIDE_CARD}>
          <div className="mx-(--page-gutter) mt-2.5 mb-4 md:m-0">
            <Skeleton className="h-68 rounded-md md:h-74" />
          </div>
        </div>
      }
      list={
        <SkeletonGroup label="กำลังโหลดประวัติ" className="divide-y divide-border px-(--page-gutter) md:absolute md:inset-0 md:overflow-hidden md:px-5">
          {Array.from({ length: 8 }, (_, i) => (
            <SkeletonRow key={i} />
          ))}
        </SkeletonGroup>
      }
    />
  )
}

function Total({ figure }: { figure: string }) {
  return (
    <>
      <div className={figure}>
        <Skeleton className="my-[0.1lh] h-[0.8lh] w-44" />
      </div>
      <div className="text-body">
        <Skeleton className="my-[0.1lh] h-[0.8lh] w-56 max-w-full" />
      </div>
    </>
  )
}
