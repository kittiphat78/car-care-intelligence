import type { ReactNode, Ref } from 'react'
import { RoofBar, ThinAwning } from '@/components/shop/Awning'
import { cn } from '@/lib/cn'

// ประวัติ drawn as the shop, one drawing for the page and for its loading state. On phones the
// month and what it brought in stand on the green wall, and everything else under the awning,
// one below the other. From 700px the tools move up into the title bar and two white cards fill
// the window under the roof: the list, and beside it the calendar or the chosen row.
//
// Each part is in the page once and only its place changes, so a word typed into the search
// before the page is ready stays, and nothing jumps when the page wakes up.

const BAND = 'md:row-start-1 md:self-center'

export function HistoryFrame({
  month,
  total,
  tools,
  head,
  side,
  list,
  alone = false,
  loading = false,
  rootRef,
  after,
}: {
  /** Which month: right of the title */
  month: ReactNode
  /** Phones: what the month brought in, on the wall */
  total: ReactNode
  /** Search, filters, export */
  tools: ReactNode
  /** Top of the list card: the total (from 700px), income or expenses, the open filters */
  head: ReactNode
  /** Calendar, customers, or the chosen row */
  side: ReactNode
  list: ReactNode
  /** Nothing stands beside the list */
  alone?: boolean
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
      className="flex min-w-0 flex-col md:grid md:grid-cols-[auto_auto_minmax(0,1fr)] md:grid-rows-[auto_auto_minmax(0,1fr)] md:gap-x-3 md:px-(--page-gutter)"
    >
      <div aria-hidden="true" className="col-span-full row-start-1 -mx-(--page-gutter) min-h-15 bg-shop-roof max-md:hidden pc-short:min-h-13" />
      <header className="on-wall iron px-(--page-gutter) md:contents">
        <div className="flex min-h-14 flex-wrap items-center gap-x-3 pt-1 md:contents">
          <h1 className={cn(BAND, 'mr-auto py-2 text-subheading md:col-start-1 text-on-wall md:mr-2 md:text-heading')}>ประวัติ</h1>
          <div className={cn(BAND, 'max-w-full md:col-start-2')}>{month}</div>
        </div>
        <div className="pb-3 md:hidden">{total}</div>
      </header>
      <ThinAwning className="md:hidden" />
      <div className={cn(BAND, 'flex min-w-0 flex-wrap items-center gap-2 md:col-start-3 px-(--page-gutter) pt-4 md:gap-3 md:px-0 md:pt-0 md:[--color-focus-ring:var(--color-on-wall)]')}>{tools}</div>
      <RoofBar className="col-span-full row-start-2 -mx-(--page-gutter) max-md:hidden" />

      <div
        className={cn(
          'relative flex flex-1 flex-col',
          'md:col-span-full md:row-start-3 md:-mt-2.5 md:grid md:grid-cols-[minmax(0,1fr)_min(21rem,45%)] md:grid-rows-[auto_minmax(16rem,1fr)] md:gap-x-4 md:pt-6.5 md:pb-6 2xl:grid-cols-[minmax(0,1fr)_min(23.25rem,45%)] pc-short:pb-4',
        )}
      >
        {/* The shade of the roof, and the paper of the list card */}
        <div aria-hidden="true" className="absolute inset-x-[calc(-1*var(--page-gutter))] top-0 h-6.5 bg-under max-md:hidden" />
        <div aria-hidden="true" className={cn('col-start-1 row-span-2 row-start-1 rounded-xl bg-surface shadow-elevation-1 max-md:hidden', alone && 'md:col-span-2')} />
        <div className={cn('relative grid grid-cols-1 gap-2 px-(--page-gutter) pt-2 md:col-start-1 md:row-start-1 md:gap-3 md:px-5 md:pt-4 md:pb-3', alone && 'md:col-span-2')}>{head}</div>
        {!alone && <div className="md:relative md:col-start-2 md:row-span-2 md:row-start-1">{side}</div>}
        <div className={cn('relative md:col-start-1 md:row-start-2', alone && 'md:col-span-2')}>{list}</div>
      </div>
      {after}
    </div>
  )
}

/** The card beside the list: as tall as what is in it, at most as tall as the window allows */
export const SIDE_CARD = 'md:absolute md:inset-x-0 md:top-0 md:max-h-full md:overflow-y-auto md:overscroll-contain md:rounded-xl md:bg-surface md:px-3 md:py-4 md:shadow-elevation-1 md:[scrollbar-width:thin] 2xl:px-5 pc-short:py-3'
