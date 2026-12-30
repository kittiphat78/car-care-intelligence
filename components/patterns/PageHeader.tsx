import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { RoofBar, ThinAwning } from '@/components/shop/Awning'

// The top of every page but the home page: one h1 on the shop's green wall with a thin
// awning under it; from 700px, the front of the roof you stand under. Things that belong to
// the whole page (search, month, export) go on it, right of the title or on the next line.

export function PageHeader({
  title,
  back,
  action,
  children,
}: {
  title: ReactNode
  /** Phones: the way back, left of the title. On wider screens the menu is in sight and says it */
  back?: ReactNode
  /** Right of the title */
  action?: ReactNode
  /** Under the title, still on the wall */
  children?: ReactNode
}) {
  return (
    <>
      <header className="on-wall iron md:bg-shop-roof md:bg-none md:[--color-track:var(--color-shop-field)] md:[--sk:var(--color-shop-field)]">
        <div className="flex min-h-14 flex-wrap items-center gap-x-3 px-(--page-gutter) py-1 md:min-h-15 md:pb-0 pc-short:min-h-13">
          {back && <div className="-mr-3 -ml-4 md:hidden">{back}</div>}
          <h1 className="mr-auto min-w-0 py-2 text-subheading break-words text-on-wall md:text-heading">{title}</h1>
          {action}
        </div>
        {children && <div className="px-(--page-gutter) pb-4 md:pt-2 md:pb-2">{children}</div>}
      </header>
      <ThinAwning className="md:hidden" />
      <RoofBar className="max-md:hidden" />
    </>
  )
}

/** The page under the awning: from 700px the shade the roof throws, then the content */
export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="relative md:-mt-2.5 md:pt-6.5">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-6.5 bg-under max-md:hidden" />
      <div className={cn('relative mx-auto w-full max-w-(--size-content-max) px-(--page-gutter) pt-4 pb-6', className)}>{children}</div>
    </div>
  )
}
