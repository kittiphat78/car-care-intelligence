import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

// A plain block the same size as the real content, so nothing moves when it arrives. It does
// not blink. Its colour follows what it lies on (--sk: page, wall, sign). Wrap a group in
// <SkeletonGroup> so screen readers hear "กำลังโหลด" once instead of a list of empty boxes.

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" data-skeleton="" className={cn('rounded-sm bg-(--sk)', className)} />
}

export function SkeletonGroup({ children, label = 'กำลังโหลด', className }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <div aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

/** One line of body text (or several) */
export function SkeletonText({ lines = 1, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-1 gap-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-4', i === lines - 1 && lines > 1 ? 'w-3/5' : 'w-full')} />
      ))}
    </div>
  )
}

/** A money figure (display size) */
export function SkeletonMoney({ className }: { className?: string }) {
  return <Skeleton className={cn('h-12 w-48', className)} />
}

/** One line of a list of cars, line for line, so the list does not grow when the cars arrive (Step 09 O-10) */
export function SkeletonRow({ className }: { className?: string }) {
  return (
    <div className={cn('flex min-h-16 items-center gap-3 py-2 md:min-h-13 md:py-1', className)}>
      <Skeleton className="h-9 w-26 shrink-0 md:h-8 md:w-24" />
      <div className="grid min-w-0 flex-1 grid-cols-1 gap-y-0.5 text-body leading-snug">
        <Skeleton className="my-[0.1lh] h-[0.8lh] w-16" />
        <Skeleton className="my-[0.1lh] h-[0.8lh] w-24 max-w-full" />
      </div>
      <div className="grid grid-cols-1 justify-items-end">
        <div className="text-subheading">
          <Skeleton className="my-[0.1lh] h-[0.8lh] w-14" />
        </div>
        <div className="text-caption">
          <Skeleton className="my-[0.1lh] h-[0.8lh] w-12" />
        </div>
      </div>
    </div>
  )
}

/** A card of the given height */
export function SkeletonCard({ className }: { className?: string }) {
  return <Skeleton className={cn('h-32 w-full rounded-xl', className)} />
}
