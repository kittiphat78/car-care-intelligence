import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

/** One part of the page could not be loaded: it says so in its own place, never ฿0 */
export function PartError({ title = 'โหลดข้อมูลไม่สำเร็จ', message, onRetry, retrying, className }: { title?: string; message?: string; onRetry?: () => void; retrying?: boolean; className?: string }) {
  return (
    <div role="alert" className={cn('grid grid-cols-1 justify-items-start gap-1 text-body', className)}>
      <p className="font-semibold">{title}</p>
      {message && <p>{message}</p>}
      {onRetry && (
        <Button variant="secondary" leadingIcon="refresh" onClick={onRetry} isLoading={retrying} className="mt-1">
          ลองอีกครั้ง
        </Button>
      )}
    </div>
  )
}
