import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { EmptyBay } from '@/components/shop/EmptyBay'

/** Nothing to list: a free bay on the shop's road, one line that says so, and what to do next */
export function EmptyState({
  title,
  children,
  action,
  className,
  artClassName,
}: {
  title: string
  children?: ReactNode
  /** A button or link */
  action?: ReactNode
  className?: string
  /** For the drawing, e.g. to leave it out where the page already shows an empty yard */
  artClassName?: string
}) {
  return (
    <div className={cn('grid grid-cols-1 justify-items-center gap-2 px-5 py-8 text-center', className)}>
      <EmptyBay className={cn('mb-2', artClassName)} />
      <p className="text-subheading text-text">{title}</p>
      {children && <p className="max-w-80 text-body text-text-secondary">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/** A part of the page failed to load. Never shows ฿0 in its place. */
export function ErrorState({
  title = 'โหลดข้อมูลไม่สำเร็จ',
  message,
  onRetry,
  retrying,
  className,
}: {
  title?: string
  /** Thai message with reference code (toUserMessage) */
  message?: string
  onRetry?: () => void
  retrying?: boolean
  className?: string
}) {
  return (
    <div role="alert" className={cn('grid grid-cols-1 justify-items-center gap-2 px-5 py-6 text-center', className)}>
      <EmptyBay failed className="mb-2" />
      <p className="text-subheading text-text">{title}</p>
      {message && <p className="max-w-80 text-body text-text-secondary">{message}</p>}
      {onRetry && (
        <Button variant="secondary" leadingIcon="refresh" onClick={onRetry} isLoading={retrying} className="mt-2">
          ลองอีกครั้ง
        </Button>
      )}
    </div>
  )
}
