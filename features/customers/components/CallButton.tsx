'use client'

import { cn } from '@/lib/cn'
import { IconButton, buttonClassName } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { formatPhone, telHref } from '../logic'

// US-03 / US-04 — call and copy a stored number. The link text is what the screen reader
// reads first ("โทร 081-234-5678", WCAG 2.5.3); who is called is added after it.

export interface CallLinkProps {
  /** Stored number (digits only) */
  number: string
  /** Read after the visible text, e.g. the customer's name */
  who?: string
  /** 'cream' and 'wall': on the green wall */
  variant?: 'secondary' | 'primary' | 'cream' | 'wall'
  /** The number is already on screen beside it (customer page): the button just says "โทร" */
  short?: boolean
  /** Only the picture of a phone, for a line of a list */
  icon?: boolean
  className?: string
}

/** <a href="tel:…"> that looks like a button, at least 44px high. Nothing for a number that is not valid. */
export function CallLink({ number, who, variant = 'secondary', short = false, icon = false, className }: CallLinkProps) {
  const href = telHref(number)
  if (!href) return null
  const shown = formatPhone(number)
  return (
    <a
      href={href}
      aria-label={who ? `โทร ${shown} ${who}` : short || icon ? `โทร ${shown}` : undefined}
      title={icon ? 'โทร' : undefined}
      className={cn(buttonClassName({ variant, size: 'sm' }), icon ? 'size-12 shrink-0 px-0!' : 'min-w-0 tabular-nums', className)}
    >
      <Icon name="phone" />
      {!icon && <span className="truncate">{short ? 'โทร' : `โทร ${shown}`}</span>}
    </a>
  )
}

/** Copies the number and says so; when the browser refuses, tells the user to select it by hand */
export function CopyNumberButton({ number, who, wall = false, className }: { number: string; who?: string; wall?: boolean; className?: string }) {
  const toast = useToast()
  const shown = formatPhone(number)

  async function copy() {
    try {
      await navigator.clipboard.writeText(number)
      toast.success(`คัดลอก ${shown} แล้ว`)
    } catch {
      toast.info('คัดลอกไม่ได้ แตะค้างที่เบอร์เพื่อคัดลอกเอง')
    }
  }

  return (
    <IconButton
      icon="copy"
      variant={wall ? 'wall' : 'secondary'}
      className={cn(wall && 'border-wall-line!', className)}
      aria-label={who ? `คัดลอกเบอร์ ${shown} ${who}` : `คัดลอกเบอร์ ${shown}`}
      title="คัดลอกเบอร์"
      onClick={() => void copy()}
    />
  )
}

/** Call + copy side by side. `wall`: on the green wall, the number to call first or one more */
export function CallActions({ number, who, short, wall, className }: { number: string; who?: string; short?: boolean; wall?: 'main' | 'more'; className?: string }) {
  if (!telHref(number)) return null
  return (
    <div className={cn('flex min-w-0 items-center gap-2', className)}>
      <CallLink number={number} who={who} short={short} variant={wall && (wall === 'main' ? 'cream' : 'wall')} className="flex-1 sm:flex-none" />
      {/* As high as the button beside it, also with a mouse */}
      <CopyNumberButton number={number} who={who} wall={!!wall} className="mouse:size-11" />
    </div>
  )
}

/** The same two as pictures, at the end of a line of the list. The number stands in the line */
export function CallIcons({ number, who, className }: { number: string; who: string; className?: string }) {
  if (!telHref(number)) return null
  return (
    <div className={className}>
      <CallLink number={number} who={who} icon />
      <CopyNumberButton number={number} who={who} />
    </div>
  )
}
