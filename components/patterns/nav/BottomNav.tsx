'use client'

import { useEffect, useRef } from 'react'
import { AppLink } from '@/components/ui/AppLink'
import { usePathname } from 'next/navigation'
import { NAV_ITEMS, badgeCount, isActivePath } from './items'
import { TabContent } from './TabIcon'

// Phones and tablets held upright (< 1000px): five places, "+" in the middle

export interface BottomNavProps {
  /** Badge numbers by href, e.g. { '/debts': 3 } (customers with unpaid jobs) */
  badges?: Partial<Record<string, number>>
}

export function BottomNav({ badges = {} }: BottomNavProps) {
  const pathname = usePathname()
  const ref = useRef<HTMLElement>(null)

  // The bar is as tall as its text needs (see below). The page's bottom padding and toasts
  // sit above it through --size-nav-bottom (64px + safe area by default), so that value
  // follows the bar's real height. While hidden it stays as it is: from 1000px nothing uses it,
  // and a page with a save bar has its own value (globals.css). Taking it away and putting it
  // back made the browser style every element of /add, and of the page after it, twice.
  useEffect(() => {
    const nav = ref.current
    if (!nav || typeof ResizeObserver === 'undefined') return
    const root = document.documentElement
    const sync = () => {
      const h = nav.getBoundingClientRect().height
      if (h > 0) root.style.setProperty('--size-nav-bottom', `${Math.ceil(h)}px`)
    }
    const observer = new ResizeObserver(sync)
    observer.observe(nav)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--size-nav-bottom')
    }
  }, [])

  return (
    <nav ref={ref} aria-label="เมนูหลัก" data-bottom-nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-bg pb-[env(safe-area-inset-bottom)] md:bg-surface lg:hidden">
      {/* min-h in rem, not a fixed 64px: with large text (system font size, zoom) the bar
          grows and keeps its labels instead of cutting them off (WCAG 1.4.4) */}
      <ul className="mx-auto grid min-h-16 max-w-(--size-content-max) grid-cols-[repeat(5,minmax(min-content,1fr))]">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, item.href)
          return (
            <li key={item.href}>
              <AppLink
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className="focus-ring flex h-full min-h-12 flex-col items-center justify-center rounded-md px-0.5 py-1 text-caption [--focus-ring-offset:-3px]"
              >
                <TabContent icon={item.icon} label={item.label} active={active} primary={item.isPrimary} count={badgeCount(badges, item.href, pathname)} />
              </AppLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
