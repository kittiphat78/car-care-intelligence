'use client'

import { useLinkStatus } from 'next/link'
import { cn } from '@/lib/cn'
import { Icon, type IconName } from '@/components/ui/Icon'
import { badgeText } from './items'

// Feedback on the tap itself, before the page answers: the tapped tab turns dark and bold
// while Next.js loads it (useLinkStatus; must sit inside the <Link>). A tab opened in the last
// 5 minutes opens from the browser's copy, so it never pends.

/** Customers who still owe, on the ค้างชำระ item */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null
  return (
    <span className={cn('grid h-5 min-w-5 place-items-center rounded-full bg-count px-1 text-caption leading-none font-semibold text-on-count', className)}>
      <span aria-hidden="true">{badgeText(count)}</span>
      <span className="sr-only">{`${count} รายค้างชำระ`}</span>
    </span>
  )
}

/** Icon and name of a place in the bottom bar */
export function TabContent({ icon, label, active, primary = false, count }: { icon: IconName; label: string; active: boolean; primary?: boolean; count: number }) {
  const { pending } = useLinkStatus()
  const lit = active || pending
  return (
    <>
      <span className={cn('relative grid h-8 place-items-center', primary && 'w-[min(3.5rem,100%)] rounded-md bg-primary text-on-primary')}>
        <Icon name={icon} size="lg" strokeWidth={lit && !primary ? 2.2 : undefined} />
        <CountBadge count={count} className="absolute -top-1 left-[calc(50%+6px)]" />
      </span>
      {/* Two lines rather than "ค้าง…": a label that does not fit (280px fold, large text) breaks
          between Thai words, and inside a word only when one word is wider than its tab */}
      <span className={cn('line-clamp-2 max-w-full text-center break-words', lit ? 'font-semibold text-text' : 'text-text-secondary')}>{label}</span>
    </>
  )
}

/** A dot on a side-menu item while its page loads (fixed place: nothing moves) */
export function PendingDot({ className }: { className?: string }) {
  const { pending } = useLinkStatus()
  return <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full bg-link transition-opacity duration-150', pending ? 'opacity-100' : 'opacity-0', className)} />
}
