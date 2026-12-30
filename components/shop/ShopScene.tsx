import { cn } from '@/lib/cn'
import { ShopFront } from './ShopFront'
import { FarTown, RoadEdge, Trees } from './Street'

/** The shop across the road as a picture of its own: town and trees behind it, the road in front */
export function ShopScene({ doors, className }: { doors?: 'open' | 'shut'; className?: string }) {
  return (
    // --road: how tall the strip of road is; the shop, the trees and the town all stand on it.
    // --front: how wide the shop is, in the middle; the trees stand half behind its left end
    <div aria-hidden="true" className={cn('relative overflow-hidden rounded-xl bg-air [--road:2.75rem]', className)}>
      <FarTown className="absolute inset-x-0 bottom-(--road) h-35 w-full" />
      <Trees className="absolute right-[calc(50%+var(--front)/2-3.875rem)] bottom-(--road) h-25 w-31" />
      <ShopFront doors={doors} className="absolute bottom-(--road) left-1/2 h-auto w-(--front) -translate-x-1/2" />
      <div className="absolute inset-x-0 bottom-0 h-(--road) bg-road">
        <RoadEdge />
      </div>
    </div>
  )
}
