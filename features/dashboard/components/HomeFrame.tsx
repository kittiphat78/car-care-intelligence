'use client'

import type { ReactNode } from 'react'
import { Awning } from '@/components/shop/Awning'
import { ShopFront } from '@/components/shop/ShopFront'
import { FarTown, Kerb, Trees } from '@/components/shop/Street'
import { cn } from '@/lib/cn'
import { WIDE, useLayouts } from '@/lib/use-media-query'

// ภาพรวม drawn as the shop. On phones: its sign on the green wall, the awning, and the yard
// under it. From 700px: the whole front seen from across the road, today's cars along the kerb,
// and white cards lying on the road.
//
// One order of parts for every screen: what you see from top to bottom is the order a screen
// reader reads and Tab follows. Only what is owed is drawn twice (a strip under the yard, a sign
// by the road), because the two layouts need it in different places; one of them is always off,
// and what is off is not made at all once the screen is known (useLayouts).

export interface HomeFrameProps {
  /** The date */
  title: ReactNode
  tools?: ReactNode
  /** Net cash today */
  net: ReactNode
  /** What is owed: the sign by the road (wide), the strip under the yard (phones) */
  oweSign: ReactNode
  oweStrip: ReactNode
  /** Today's cars: along the kerb (wide), in the yard with a line of words (phones) */
  queue?: ReactNode
  yard: ReactNode
  /** Shut while the figures load */
  doors?: 'open' | 'shut'
  list: ReactNode
  money: ReactNode
  customers: ReactNode
}

// A white card from 700px, a part of the page itself on phones
const CARD = 'min-w-0 md:rounded-xl md:bg-surface md:p-5 md:shadow-elevation-1'

export function HomeFrame({ title, tools, net, oweSign, oweStrip, queue, yard, doors = 'open', list, money, customers }: HomeFrameProps) {
  const { wide, narrow } = useLayouts(WIDE)
  return (
    <>
      <div
        className={cn(
          'relative max-md:on-wall max-md:iron max-md:pb-4',
          'md:flex md:min-h-121 md:flex-col md:overflow-hidden md:bg-air md:text-text lg:min-h-91 3xl:min-h-98',
          // --road: how tall the road is; --front: how wide the shop is
          'md:[--front:min(54%,440px)] md:[--road:8.5rem] lg:[--front:min(38.5%,400px)] xl:[--front:min(38.5%,446px)] 3xl:[--front:min(38.5%,500px)]',
        )}
      >
        {wide && <FarTown className="absolute inset-x-0 bottom-(--road) h-33 w-full max-md:hidden" />}
        <header className="relative z-3 flex min-h-14 flex-wrap items-center gap-x-1 pt-1 pr-2 pl-5 md:min-h-13 md:px-(--page-gutter) md:pt-0">
          <h1 className="mr-auto py-2 text-subheading">{title}</h1>
          {/* With large text they move to a line of their own, together */}
          <div className="ml-auto flex flex-wrap justify-end gap-x-1">{tools}</div>
        </header>
        {net}
        {wide && (
          <>
            <Trees className="absolute bottom-(--road) max-md:hidden md:right-[calc(8px+var(--front))] md:h-20 md:w-25 lg:right-[calc(4px+var(--front))] lg:h-25 lg:w-31 xl:right-[calc(20px+var(--front))]" />
            {/* Its two legs stand on the pavement */}
            <div className="absolute z-2 before:absolute before:top-full before:left-7 before:h-6 before:w-1.5 before:bg-shop-roof after:absolute after:top-full after:right-7 after:h-6 after:w-1.5 after:bg-shop-roof max-md:hidden md:bottom-[calc(var(--road)+24px)] md:left-6 md:w-55 lg:right-[calc(44px+var(--front))] lg:left-auto lg:w-44 xl:right-[calc(100px+var(--front))] xl:w-47">
              {oweSign}
            </div>
            <ShopFront doors={doors} className="absolute right-(--page-gutter) bottom-(--road) h-auto w-(--front) max-md:hidden" />
            <div className="relative mt-auto h-(--road) shrink-0 bg-road max-md:hidden">
              <div aria-hidden="true" className="h-2.5 bg-pave" />
              <Kerb />
              <div className="absolute inset-0 px-4 pt-5 lg:px-5">{queue}</div>
            </div>
          </>
        )}
      </div>
      {narrow && (
        <>
          <Awning className="md:hidden" />
          {/* The yard reaches up behind the awning, which throws its shade on it */}
          <div className="relative -mt-4 bg-floor pt-7 pb-4 text-on-floor [--sk:var(--color-pave)] md:hidden">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-7 bg-floor-shade" />
            <div className="relative px-5">{yard}</div>
          </div>
          <div className="md:hidden">{oweStrip}</div>
        </>
      )}

      <div
        className={cn(
          'relative z-2 md:-mt-7 md:grid md:grid-cols-2 md:items-start md:gap-4 md:px-(--page-gutter) md:pb-7',
          'xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.15fr)_minmax(0,0.85fr)] 2xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.25fr)_minmax(0,0.8fr)]',
          // On an upright tablet the chart takes the second row alone: read the rows as they look
          'md:max-lg:[reading-flow:grid-rows]',
        )}
      >
        <div className={cn(CARD, 'max-md:px-5 max-md:pt-6 lg:max-xl:row-span-2')}>{list}</div>
        <div className={cn(CARD, 'max-md:mt-6 max-md:bg-month max-md:px-5 max-md:pt-6 max-md:pb-2 md:max-lg:col-span-2 md:max-lg:row-start-2')}>{money}</div>
        <div className={cn(CARD, 'max-md:px-5 max-md:pt-6 max-md:pb-8')}>{customers}</div>
      </div>
    </>
  )
}
