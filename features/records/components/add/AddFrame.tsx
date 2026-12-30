import type { ReactNode } from 'react'
import { AppLink } from '@/components/ui/AppLink'
import { Icon } from '@/components/ui/Icon'
import { RoofBar, ThinAwning } from '@/components/shop/Awning'
import { Kerb } from '@/components/shop/Street'
import { cn } from '@/lib/cn'

// บันทึก drawn as the shop. On phones the plate (or the amount) is typed on the green wall and
// the rest of the form stands under the awning. From 700px the plate stands on the road in
// front of the shop with the last cars of the day beside it, and two white cards lie on the
// road: the form, and the list of the day.

/** The title bar: a way out, the date, income or expense */
export function AddHeader({ date, tabs }: { date?: ReactNode; tabs?: ReactNode }) {
  return (
    <header className="on-wall iron md:bg-shop-roof md:bg-none md:[--color-track:var(--color-shop-field)] md:[--sk:var(--color-shop-field)]">
      {/* On phones the date is a line of its own under the title; on their side there is room beside it */}
      <div className="flex flex-wrap items-center gap-x-1 px-(--page-gutter) pt-1 md:min-h-15 md:gap-x-3 md:pt-0 pc-short:min-h-13">
        {/* The side menu is there from 1000px */}
        <AppLink href="/" aria-label="ปิดหน้าบันทึก" className="press focus-ring -ml-[12px] grid size-12 shrink-0 place-items-center rounded-md hover:bg-wall-deep lg:hidden">
          <Icon name="x" size="lg" />
        </AppLink>
        <h1 className="mr-auto py-2 text-subheading md:mr-2 md:text-heading">บันทึก</h1>
        <div className="max-md:order-2 max-md:basis-full short:max-md:order-1! short:max-md:mr-3 short:max-md:basis-auto!">{date}</div>
        <div className="max-md:order-1 md:ml-auto">{tabs}</div>
      </div>
    </header>
  )
}

/** Under the title bar: the roof, then whatever the editor puts on the road and the cards */
export function AddBody({ children }: { children: ReactNode }) {
  return (
    <>
      <RoofBar className="max-md:hidden" />
      <div
        className={cn(
          'flex flex-1 flex-col',
          'md:grid md:grid-cols-1 md:content-start md:gap-x-4 md:px-(--page-gutter) md:pb-6 pc-short:pb-4',
          // The last row takes what is left of the window
          'lg:grid-cols-[minmax(0,1fr)_21.25rem] lg:grid-rows-[auto_minmax(0,1fr)] lg:content-stretch xl:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_23.25rem]',
        )}
      >
        {children}
      </div>
    </>
  )
}

/** The plate or the amount: on the wall (phones), on the road with `lane` beside it (from 700px) */
export function EntryStrip({ children, lane }: { children: ReactNode; lane?: ReactNode }) {
  return (
    <>
      <div
        className={cn(
          // Over the last pixel of the title bar: between two boxes of the wall a line shows through
          'px-(--page-gutter) pb-1 max-md:-mt-px max-md:pt-px max-md:on-wall max-md:iron',
          'md:relative md:col-span-full md:-mx-(--page-gutter) md:-mt-2.5 md:grid md:min-h-40 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-x-6 md:bg-road md:pt-8 md:pb-7 md:text-on-floor lg:grid-cols-[minmax(0,27.5rem)_minmax(29rem,1fr)] 3xl:grid-cols-[30rem_minmax(0,1fr)] pc-short:min-h-37 pc-short:pt-6.5',
        )}
      >
        {/* The shade of the roof, and the kerb the shop stands on */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 max-md:hidden">
          <div className="h-5 bg-under pc-short:h-3.5" />
          <Kerb />
        </div>
        {children}
        {lane}
      </div>
      <ThinAwning className="md:hidden" />
    </>
  )
}

/** The white card with the form (the page itself on phones). The save bar is its last part. */
export function FormCard({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 flex-col md:relative md:z-1 md:-mt-5 md:rounded-xl md:bg-surface md:shadow-elevation-1">{children}</div>
}
