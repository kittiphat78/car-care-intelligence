import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon, type IconName } from './Icon'

// A status in words, with an icon where it helps. No pill around it: a list of cars would
// turn into a wall of capsules.

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'wash' | 'polish' | 'info'

const TONES: Record<BadgeTone, string> = {
  neutral: 'font-semibold text-text-secondary',
  success: 'text-text-tertiary',
  warning: 'font-semibold text-unpaid',
  danger: 'font-semibold text-danger-text',
  wash: 'text-text-secondary',
  polish: 'text-text-secondary',
  info: 'font-semibold text-info-text',
}

export function Badge({ tone = 'neutral', icon, children, className }: { tone?: BadgeTone; icon?: IconName; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 text-caption whitespace-nowrap', TONES[tone], className)}>
      {icon && <Icon name={icon} size="sm" />}
      {children}
    </span>
  )
}
