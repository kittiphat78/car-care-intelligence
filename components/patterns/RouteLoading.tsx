import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Card } from '@/components/ui/Card'
import { SkeletonCard, SkeletonGroup, SkeletonRow, SkeletonText } from '@/components/ui/Skeleton'
import { PageBody, PageHeader } from './PageHeader'

// What a page shows the moment its tab is tapped, while the server answers (the
// loading.tsx of each route). Next.js prefetches it with the links in the nav, so it
// needs no request. The frame is the page's own: title and awning are already there, plain
// blocks stand where the data goes.

export function RouteLoading({ title, label, className, children }: { title: ReactNode; label: string; className?: string; children: ReactNode }) {
  return (
    <div data-route-loading="">
      <PageHeader title={title} />
      <PageBody>
        <SkeletonGroup label={label} className={cn('grid grid-cols-1 gap-4', className)}>
          {children}
        </SkeletonGroup>
      </PageBody>
    </div>
  )
}

/** A card of list rows, like the record and customer lists */
export function SkeletonRowsCard({ rows = 6 }: { rows?: number }) {
  return (
    <Card>
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonRow key={i} />
      ))}
    </Card>
  )
}

/** A control the height of a text field, tab bar or search box */
export function SkeletonField() {
  return <SkeletonCard className="h-12 rounded-md" />
}

export { SkeletonCard, SkeletonText }
