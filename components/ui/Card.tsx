import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

// White paper on the grey page from 700px; a thin line around it on phones, where the page
// itself is white. An interactive card is a real <a> or <button> wrapped around <Card>, not a
// div with role="button".

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  tone?: 'default' | 'warning'
  /** Hover elevation for a card that sits inside a link or button */
  interactive?: boolean
  as?: 'div' | 'section' | 'article'
}

export function Card({ children, tone = 'default', interactive = false, as: Tag = 'div', className, ...rest }: CardProps) {
  return (
    <Tag
      className={cn(
        'rounded-xl p-(--card-padding)',
        tone === 'warning' ? 'bg-warning-subtle' : 'bg-surface max-md:border max-md:border-border md:shadow-elevation-1',
        interactive && 'transition-colors duration-150 hover:bg-surface-2',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
