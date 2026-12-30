import { useId } from 'react'
import { cn } from '@/lib/cn'

// Stands where a list would be: a free bay on the shop's road, a bucket waiting in it. When
// loading failed, two traffic cones close the bay instead.

const BUCKET = (
  <>
    <path d="M10 14h28l-4 26H14z" />
    <path d="M12 14a12 10 0 0 1 24 0" fill="none" stroke="currentColor" strokeWidth="2.5" />
  </>
)
export const CONE = (
  <>
    <path d="M24 6l10 28H14z" />
    <rect x="8" y="35" width="32" height="5" rx="1.5" />
  </>
)
const HOSE = (
  <g fill="none" stroke="currentColor" strokeWidth="3.5">
    <circle cx="22" cy="26" r="12" />
    <circle cx="22" cy="26" r="5.5" />
    <path d="M34 26v12h8" />
  </g>
)
const PROPS = [BUCKET, CONE, HOSE] as const

/** Things standing in the free bays of the yard: bucket, cone, hose */
export function ShopProp({ index, className }: { index: number; className?: string }) {
  return (
    <svg viewBox="0 0 48 44" fill="currentColor" aria-hidden="true" focusable="false" className={cn('block', className)}>
      {PROPS[index % PROPS.length]}
    </svg>
  )
}

export function EmptyBay({ failed = false, className }: { failed?: boolean; className?: string }) {
  const clip = useId()
  return (
    <svg viewBox="0 0 240 88" aria-hidden="true" focusable="false" className={cn('block h-22 w-60 max-w-full', className)}>
      <defs>
        <clipPath id={clip}>
          <rect width="240" height="88" rx="10" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <path d="M0 0h240v88H0z" className="fill-road" />
        <path d="M0 0h240v8H0z" className="fill-pave" />
        <path d="M0 8h240v6H0z" className="fill-kerb" />
        <path d="M0 8h36v6H0zM72 8h36v6H72zM144 8h36v6h-36zM216 8h24v6h-24z" className="fill-kerb-2" />
        <path d="M68 88V30M172 88V30" fill="none" strokeWidth="3" className="stroke-floor-line" />
        {failed ? (
          <g fill="currentColor" className="text-car-due">
            <g transform="translate(76 32)">{CONE}</g>
            <g transform="translate(116 32)">{CONE}</g>
          </g>
        ) : (
          <g fill="currentColor" transform="translate(92 34)" className="text-car">
            {BUCKET}
          </g>
        )}
      </g>
    </svg>
  )
}
