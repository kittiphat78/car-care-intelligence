import type { ReactNode, Ref } from 'react'
import { RoofBar, ThinAwning } from '@/components/shop/Awning'
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton'
import { RoadEdge } from '@/components/shop/Street'
import { cn } from '@/lib/cn'

// ลูกค้า drawn as the shop, one drawing for the page and for its loading state. On phones the
// search stands on the green wall and the names under the awning. From 700px the search moves
// up into the title bar, and two white cards fill the window under the roof: the names, and the
// chosen customer beside them.
//
// Each part is in the page once and only its place changes, so a word typed into the search
// before the page is ready stays, and nothing jumps when the page wakes up.

const BAND = 'md:row-start-1 md:self-center'

export function CustomersFrame({
  search,
  count,
  action,
  children,
  loading = false,
  rootRef,
  after,
}: {
  search: ReactNode
  /** How many customers there are, or were found */
  count: ReactNode
  /** Adding a customer: right of the title */
  action: ReactNode
  children: ReactNode
  /** Plain blocks in every place: the page is on its way */
  loading?: boolean
  rootRef?: Ref<HTMLDivElement>
  /** Dialogs */
  after?: ReactNode
}) {
  return (
    <div
      ref={rootRef}
      data-fill=""
      data-route-loading={loading ? '' : undefined}
      data-toasts="start"
      className="flex min-w-0 flex-col md:grid md:grid-cols-[auto_minmax(0,1fr)_auto_auto] md:grid-rows-[auto_auto_minmax(0,1fr)] md:gap-x-3 md:px-(--page-gutter)"
    >
      <div aria-hidden="true" className="col-span-full row-start-1 -mx-(--page-gutter) min-h-15 bg-shop-roof max-md:hidden pc-short:min-h-13" />
      <header className="on-wall iron grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-(--page-gutter) pb-3 md:contents md:[--sk:var(--color-shop-field)]!">
        <h1 className={cn(BAND, '-mb-1 flex min-h-14 items-center pt-1 text-subheading text-on-wall md:col-start-1 md:mr-2 md:mb-0 md:min-h-0 md:pt-0 md:text-heading')}>ลูกค้า</h1>
        <div className={cn(BAND, 'col-span-full row-start-2 md:col-span-1 md:col-start-2 md:w-full md:max-w-105')}>{search}</div>
        <div className={cn(BAND, 'col-span-full row-start-3 text-body text-on-wall-2 md:col-span-1 md:col-start-3')}>{count}</div>
        <div className={cn(BAND, 'col-start-2 row-start-1 -mb-1 pt-1 md:col-start-4 md:mb-0 md:pt-0')}>{action}</div>
      </header>
      <ThinAwning className="md:hidden" />
      <RoofBar className="col-span-full row-start-2 -mx-(--page-gutter) max-md:hidden" />
      <div className="relative flex flex-1 flex-col md:col-span-full md:row-start-3 md:-mt-2.5 md:min-h-104 md:pt-6.5 md:pb-6 pc-short:pb-4">
        {/* The shade of the roof */}
        <div aria-hidden="true" className="absolute inset-x-[calc(-1*var(--page-gutter))] top-0 h-6.5 bg-under max-md:hidden" />
        {children}
      </div>
      {after}
    </div>
  )
}

/** The names, and from 700px one customer beside them. Both are as tall as the window has room for */
export function CustomerColumns({ names, card }: { names: ReactNode; card: ReactNode }) {
  return (
    <div className="relative [--names:min(20rem,50%)] md:absolute md:inset-x-0 md:top-6.5 md:bottom-6 lg:[--names:max(45%,calc(100%-26.5rem))] 3xl:[--names:calc(100%-29rem)] pc-short:bottom-4">
      <div className="@container md:h-full md:w-(--names) md:overflow-y-auto md:overscroll-contain md:rounded-xl md:bg-surface md:shadow-elevation-1 md:[scrollbar-width:thin]">{names}</div>
      {card && (
        // Its height is the window's, but only the card itself is painted: a short one ends sooner
        <div className="pointer-events-none absolute inset-y-0 right-0 left-[calc(var(--names)+1rem)] flex flex-col max-md:hidden *:pointer-events-auto">{card}</div>
      )}
    </div>
  )
}

/** The chosen customer beside the names */
export const CARD = 'min-h-0 overflow-y-auto overscroll-contain rounded-xl bg-surface shadow-elevation-1 outline-none [scrollbar-width:thin]'

/** Under the roof when there is nobody to list */
export const ALONE = 'relative md:rounded-xl md:bg-surface md:shadow-elevation-1'

// A name, the cars and the number. How they stand follows from the width of the names card: under
// each other; with the buttons to call and to copy beside them (28rem, and always on phones); the
// number beside the cars (32rem); and a table of three columns (40rem)
const COLUMNS = 'md:@min-[40rem]:grid md:@min-[40rem]:grid-cols-[minmax(0,1.3fr)_minmax(15rem,1fr)_13.25rem] md:@min-[40rem]:gap-x-3 md:@min-[40rem]:px-5'
export const ROW = cn('relative flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border px-(--page-gutter) py-3 first:border-t-0 md:px-4 md:@min-[40rem]:min-h-16 md:@min-[40rem]:py-2', COLUMNS)
/** The parts of a row, up to where each has its own column */
export const STACK = 'grid min-w-[min(100%,9rem)] flex-1 grid-cols-1 items-center gap-x-3 gap-y-1 md:@min-[32rem]:grid-cols-[15rem_minmax(0,1fr)] md:@min-[40rem]:contents'
export const WHOLE_LINE = 'md:@min-[32rem]:col-span-2 md:@min-[40rem]:col-span-1'
export const CARS_CELL = 'md:@min-[40rem]:col-start-2 md:@min-[40rem]:row-span-2 md:@min-[40rem]:row-start-1'
export const NUMBER_CELL = 'md:@min-[40rem]:col-start-3 md:@min-[40rem]:row-span-2 md:@min-[40rem]:row-start-1'
export const REACH = 'relative ml-auto flex shrink-0 gap-2 md:hidden md:@min-[28rem]:flex md:@min-[40rem]:col-start-3 md:@min-[40rem]:row-span-2 md:@min-[40rem]:row-start-1'

export function ColumnHeads() {
  return (
    <div aria-hidden="true" className={cn('sticky top-0 z-2 hidden h-10 items-center border-b border-border bg-surface text-body text-text-secondary', COLUMNS)}>
      <span>ชื่อ</span>
      <span>รถ</span>
      <span>เบอร์</span>
    </div>
  )
}

// ── While the customers are on their way ─────────────────────────────────────

const LINE = 'my-[0.1lh] h-[0.8lh]'
const NAMES = ['w-28', 'w-48', 'w-36', 'w-32', 'w-24', 'w-40', 'w-28', 'w-36']

export const SearchSkeleton = () => <Skeleton className="h-12 rounded-md" />
export const AddSkeleton = () => <Skeleton className="h-12 w-34 rounded-md mouse:h-11" />
export const CountSkeleton = () => <Skeleton className={cn(LINE, 'w-22')} />

/** Line for line the size of what comes */
export function CustomersSkeleton() {
  return (
    <SkeletonGroup label="กำลังโหลดรายชื่อลูกค้า">
      <CustomerColumns
        names={
          <>
            <ColumnHeads />
            {NAMES.map((width, i) => (
              <div key={i} className={ROW}>
                <div className={STACK}>
                  <div className={cn(WHOLE_LINE, 'text-subheading md:@min-[40rem]:row-span-2 md:@min-[40rem]:row-start-1')}>
                    <Skeleton className={cn(LINE, 'max-w-full', width)} />
                  </div>
                  <div className={cn('flex gap-2', CARS_CELL)}>
                    <Skeleton className="h-7.5 w-19" />
                    <Skeleton className="h-7.5 w-19" />
                  </div>
                  <div className={cn('text-body', NUMBER_CELL)}>
                    <Skeleton className={cn(LINE, 'w-24')} />
                  </div>
                </div>
                <div className={cn(REACH, 'md:@min-[40rem]:ml-auto')}>
                  <Skeleton className="size-12 rounded-md" />
                  <Skeleton className="size-12 rounded-md" />
                </div>
              </div>
            ))}
          </>
        }
        card={
          <div className={CARD}>
            <div className="flex justify-between px-5 pt-5 pb-3">
              <div className="text-heading">
                <Skeleton className={cn(LINE, 'w-40')} />
              </div>
              <Skeleton className="h-12 w-22 rounded-md mouse:h-11" />
            </div>
            <div className="flex items-center justify-between px-5 pb-4">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-12 w-36 rounded-md mouse:h-11" />
            </div>
            <RoadEdge />
            <div className="h-47 bg-road" />
            <div className="h-44" />
          </div>
        }
      />
    </SkeletonGroup>
  )
}
