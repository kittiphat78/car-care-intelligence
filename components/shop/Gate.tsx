import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { GateScene } from './GatePicture'

// The pages in front of the shop, without a menu: sign-in, a page that broke, a page that does
// not exist. The card with the words stands on the road, from 1000px beside the shop. The
// picture is handed in: two of the pages fetch theirs only when it is needed.

/** The box the picture is drawn in, and the measures it is drawn to (ShopScene) */
const SCENE = cn(
  'relative h-75 [--far:8.75rem] [--front:min(88%,23.75rem)] [--mid:50%] [--road:5.25rem]',
  'md:h-115 md:[--far:11.25rem] md:[--front:32.5rem] md:[--road:7.5rem]',
  // A phone on its side, or with its keyboard up: the form comes first
  'short:h-40 short:[--far:max(5rem,12.5vw)] short:[--front:min(88%,13.5rem)] short:[--road:3.25rem]',
  // Beside the card, as large as the window; the shop ends before the card begins. The town is
  // eight times as wide as it is tall: 12.5vw keeps its power line on very wide screens
  'lg:absolute lg:inset-0 lg:h-auto lg:[--far:max(13.75rem,12.5vw)] lg:[--front:min(48%,43.75rem,86%-26rem)] lg:[--mid:calc(7%+var(--front)/2)] lg:[--road:28%] 3xl:[--front:min(48%,56rem)]',
)

export function Gate({ scene, picture, children }: { scene: GateScene; picture: ReactNode; children: ReactNode }) {
  return (
    <div className="relative grid min-h-full grid-cols-1 content-start bg-road pb-6 lg:content-center lg:bg-air lg:py-6">
      <div aria-hidden="true" className={cn('bg-air', SCENE)}>
        {picture}
      </div>
      <div
        className={cn(
          'relative mx-4 rounded-xl bg-surface p-5 shadow-elevation-1 md:mx-auto md:w-110 md:p-6 lg:mr-[7%] lg:w-98',
          // Over the road; lower where something stands on it
          scene === 'shut' ? '-mt-9 md:-mt-14 short:-mt-6' : '-mt-2 md:-mt-6 short:-mt-1',
          'lg:mt-0!',
        )}
      >
        {children}
      </div>
    </div>
  )
}
