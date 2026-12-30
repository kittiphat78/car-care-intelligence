import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { FarTown, RoadEdge, Trees } from './Street'

/**
 * The shop across the road as a picture: town and trees behind it, the road in front. It is
 * drawn to the size of its box. What sets it out, given with className:
 *   --road   how tall the strip of road is; everything stands on its edge
 *   --front  how wide the shop is
 *   --mid    where the middle of the shop is, from the left
 *   --far    how tall the town is
 */
export function ShopScene({
  front,
  onRoad,
  trees = 'right-[calc(100%-var(--mid)+var(--front)/2-3.875rem)] h-25 w-31',
  className,
}: {
  /** What stands across the road, as wide as its box: the shop (ShopFront, ShopDrawing), a sign */
  front: ReactNode
  /** What stands on the road; its middle is under the middle of the shop */
  onRoad?: ReactNode
  /** Size and place of the trees: half behind the left end of the shop */
  trees?: string
  className?: string
}) {
  return (
    <div aria-hidden="true" className={cn('overflow-hidden bg-air', className)}>
      <FarTown className="absolute inset-x-0 bottom-(--road) h-(--far) w-full" />
      <Trees className={cn('absolute bottom-(--road)', trees)} />
      <div className="absolute bottom-(--road) left-(--mid) w-(--front) -translate-x-1/2">{front}</div>
      <div className="absolute inset-x-0 bottom-0 h-(--road) bg-road">
        <RoadEdge />
        {onRoad && <div className="absolute top-0 left-(--mid)">{onRoad}</div>}
      </div>
    </div>
  )
}
