import type { ReactNode } from 'react'
import { RoofBar, ThinAwning } from '@/components/shop/Awning'
import { Kerb } from '@/components/shop/Street'
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'

// ค้างชำระ drawn as the shop, one drawing for the page and for its loading state. On phones what
// is owed stands on the green wall, and the customers under the awning. From 700px each customer
// is a white card. From 1000px the names stand at the left, and one customer's bill at the right.

export function DebtsFrame({
  total,
  sort,
  children,
  loading = false,
  busy = false,
}: {
  /** Phones: what is owed, on the wall */
  total?: ReactNode
  /** Under the awning on phones, in the title bar from 700px */
  sort?: ReactNode
  children: ReactNode
  /** Plain blocks in every place: the page is on its way */
  loading?: boolean
  /** The page is updating behind what it shows */
  busy?: boolean
}) {
  return (
    <div
      data-fill=""
      data-route-loading={loading ? '' : undefined}
      aria-busy={busy || undefined}
      className="flex min-w-0 flex-col md:grid md:grid-cols-[minmax(0,1fr)_auto] md:grid-rows-[auto_auto_minmax(0,1fr)] md:px-(--page-gutter)"
    >
      <div aria-hidden="true" className="col-span-full row-start-1 -mx-(--page-gutter) min-h-15 bg-shop-roof max-md:hidden pc-short:min-h-13" />
      <header className="on-wall iron px-(--page-gutter) pb-3 md:contents">
        <h1 className="flex min-h-14 items-center pt-1 text-subheading text-on-wall md:col-start-1 md:row-start-1 md:min-h-0 md:self-center md:pt-0 md:text-heading">ค้างชำระ</h1>
        {total}
      </header>
      <ThinAwning className="md:hidden" />
      {sort && (
        <div className="px-(--page-gutter) pt-4 pb-1 md:on-wall md:col-start-2 md:row-start-1 md:self-center md:bg-transparent! md:p-0 md:[--color-track:var(--color-shop-field)]! md:[--sk:var(--color-shop-field)]!">{sort}</div>
      )}
      <RoofBar className="col-span-full row-start-2 -mx-(--page-gutter) max-md:hidden" />
      <div className="relative flex flex-1 flex-col md:col-span-full md:row-start-3 md:-mt-2.5 md:pt-6.5 md:pb-6 lg:min-h-104 pc-short:pb-4">
        {/* The shade of the roof */}
        <div aria-hidden="true" className="absolute inset-x-[calc(-1*var(--page-gutter))] top-0 h-6.5 bg-under max-md:hidden" />
        {children}
      </div>
    </div>
  )
}

/**
 * The names and, from 1000px, the bill beside them. There the names are one white card, at most
 * as tall as the window has room for, and DETAIL places the chosen customer next to it.
 */
export function DebtColumns({ sign, children }: { sign: ReactNode; children: ReactNode }) {
  return (
    <div className="relative flex flex-col [--names:22.25rem] lg:absolute lg:inset-x-0 lg:top-6.5 lg:bottom-6 lg:block 2xl:[--names:23.25rem] pc-short:bottom-4">
      <div className="flex flex-col md:gap-4 lg:max-h-full lg:w-(--names) lg:gap-0 lg:overflow-hidden lg:rounded-xl lg:bg-surface lg:shadow-elevation-1">
        <div className="max-md:hidden lg:shrink-0">{sign}</div>
        <div className="flex flex-col md:gap-4 lg:block lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]">{children}</div>
      </div>
    </div>
  )
}

/** One customer: a band of the page on phones, a white card from 700px, a line of the names from 1000px */
export const CUSTOMER = 'border-t-8 border-surface-2 first:border-t-0 md:rounded-xl md:border-t-0 md:bg-surface md:shadow-elevation-1 lg:rounded-none lg:border-t lg:border-border lg:shadow-none'

/** The chosen customer beside the names. It is placed by DebtColumns, not by the names it stands in, so they do not cut it off */
export const DETAIL = 'lg:absolute lg:top-0 lg:right-0 lg:left-[calc(var(--names)+1rem)] lg:max-h-full lg:overflow-hidden lg:rounded-xl lg:bg-surface lg:shadow-elevation-1'

/** Under the title bar when there is nothing to list */
export const ALONE = 'relative md:rounded-xl md:bg-surface md:shadow-elevation-1'

/** Where the order is chosen, while the page is on its way */
export const SortSkeleton = () => <Skeleton className="h-12 rounded-lg md:w-52 mouse:h-11" />

const LINE = 'my-[0.1lh] h-[0.8lh]'
const NAMES = ['w-32', 'w-44', 'w-28', 'w-36', 'w-24']

/** Line for line the size of what comes */
export function DebtsSkeleton() {
  return (
    <SkeletonGroup label="กำลังโหลดรายการค้างชำระ">
      <DebtColumns sign={<DebtSign />}>
        {NAMES.map((width, i) => (
          <div key={i} className={CUSTOMER}>
            <div className="flex flex-wrap gap-x-2 gap-y-1 px-(--page-gutter) py-3 md:px-5 lg:min-h-19 lg:py-3.5">
              <div className="flex-1 text-subheading">
                <Skeleton className={cn(LINE, width)} />
              </div>
              <div className="text-heading lg:text-subheading">
                <Skeleton className={cn(LINE, 'w-18')} />
              </div>
              <div className="basis-full text-body">
                <Skeleton className={cn(LINE, 'w-36')} />
              </div>
            </div>
            <div className="flex gap-2 px-(--page-gutter) pb-4 md:px-5 lg:hidden">
              <Skeleton className="h-12 flex-1 rounded-md md:max-w-70" />
              <Skeleton className="h-12 w-24 rounded-md" />
              <Skeleton className="h-12 w-24 rounded-md" />
            </div>
            {i === 0 && (
              <div className={cn('max-lg:hidden', DETAIL)}>
                <div className="flex justify-between px-5 pt-5 pb-3 pc-short:pt-4">
                  <div>
                    <div className="text-heading">
                      <Skeleton className={cn(LINE, 'w-44')} />
                    </div>
                    <div className="mt-1 text-body">
                      <Skeleton className={cn(LINE, 'w-56')} />
                    </div>
                  </div>
                  <div className="text-total">
                    <Skeleton className={cn(LINE, 'w-32')} />
                  </div>
                </div>
                <div className="flex gap-2 px-5 pb-5">
                  <Skeleton className="h-12 max-w-70 flex-1 rounded-md mouse:h-11" />
                  <Skeleton className="h-12 w-26 rounded-md mouse:h-11" />
                  <Skeleton className="h-12 w-22 rounded-md mouse:h-11" />
                </div>
                <RoadEdge />
                <div className="h-54 bg-road" />
              </div>
            )}
          </div>
        ))}
      </DebtColumns>
    </SkeletonGroup>
  )
}

/** The pavement and the painted kerb, where the road with the cars begins (from 700px) */
export function RoadEdge({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('shrink-0', className)}>
      <div className="h-2.5 bg-pave" />
      <Kerb />
    </div>
  )
}

/** From 700px: the sign that says what is owed in all. Without `children` the amount is on its way */
export function DebtSign({ who, children }: { who?: string; children?: ReactNode }) {
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-3 rounded-xl bg-post px-5 py-3 text-body leading-snug text-on-post [--sk:var(--color-sk-post)] lg:rounded-none">
      <span className="grid grid-cols-1">
        <span className="font-semibold">ค้างชำระทั้งหมด</span> <span>{who ?? <span aria-hidden="true" className="my-[0.1lh] block h-[0.8lh] w-24 rounded-sm bg-(--sk)" />}</span>
      </span>{' '}
      <span className="text-title-lg">{children ?? <span aria-hidden="true" className="my-[0.1lh] block h-[0.8lh] w-32 rounded-sm bg-(--sk)" />}</span>
    </p>
  )
}
