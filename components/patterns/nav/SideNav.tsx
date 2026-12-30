'use client'

import { AppLink } from '@/components/ui/AppLink'
import { usePathname, useSearchParams } from 'next/navigation'
import { cn } from '@/lib/cn'
import { pushOnPlainClick } from '@/lib/url-state'
import { Icon } from '@/components/ui/Icon'
import { useTheme } from '@/components/patterns/theme'
import { AppMark } from '@/components/shop/AppMark'
import { MORE_ITEM, NAV_ITEMS, badgeCount, isActivePath, withLogoutParam, type NavItem } from './items'
import { CountBadge, PendingDot } from './TabIcon'

// Computers and tablets on their side: icons over names from 1000px, icon and name on one
// line from 1200px. Light and quiet, so the shop beside it is what you look at.

export interface SideNavProps {
  badges?: Partial<Record<string, number>>
}

const ROW =
  'focus-ring [--focus-ring-offset:-3px] relative flex min-h-14 w-full flex-col items-center justify-center rounded-md text-caption transition-colors duration-150 xl:min-h-12 xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:text-body xl:mouse:min-h-11'
const rowClass = (active: boolean) => cn(ROW, active ? 'bg-primary-subtle font-semibold text-link' : 'text-text-secondary hover:bg-surface-2 hover:text-text')

function NavRow({ item, pathname, count = 0 }: { item: NavItem; pathname: string; count?: number }) {
  const active = isActivePath(pathname, item.href)
  return (
    <li>
      <AppLink href={item.href} aria-current={active ? 'page' : undefined} className={rowClass(active)}>
        <Icon name={item.icon} size="lg" />
        <span>{item.label}</span>
        <PendingDot className="absolute top-2 right-2 xl:static xl:ml-auto" />
        <CountBadge count={count} className="absolute top-1 left-[calc(50%+6px)] xl:static" />
      </AppLink>
    </li>
  )
}

export function SideNav({ badges = {} }: SideNavProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { theme, setTheme } = useTheme()
  const other = theme === 'dark' ? 'light' : 'dark'
  const adding = isActivePath(pathname, '/add')

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-(--size-sidebar) flex-col gap-1 overflow-y-auto border-r border-border bg-side p-2 [scrollbar-width:none] lg:flex xl:py-3 xl:pr-4 xl:pl-3">
      <div className="grid justify-items-center gap-1 pt-1 pb-2 xl:grid-cols-[auto_1fr] xl:items-center xl:justify-items-start xl:gap-3 xl:px-1 xl:pb-3">
        <AppMark />
        <span className="text-body font-semibold text-text xl:text-heading">ล้างขัด</span>
      </div>

      <AppLink
        href="/add"
        aria-current={adding ? 'page' : undefined}
        className={cn(
          'press focus-ring mb-1 flex min-h-13 shrink-0 items-center justify-center gap-2 rounded-md bg-primary text-body font-semibold text-on-primary hover:bg-primary-hover xl:mb-2 xl:justify-start xl:px-3.5',
          adding && 'ring-3 ring-primary-subtle',
        )}
      >
        <Icon name="plus" />
        <span className="max-xl:sr-only">บันทึกรายการ</span>
      </AppLink>

      <nav aria-label="เมนูหลัก" className="flex grow flex-col gap-1">
        <ul className="grid grid-cols-1 gap-1">
          {NAV_ITEMS.filter((item) => !item.isPrimary).map((item) => (
            <NavRow key={item.href} item={item} pathname={pathname} count={badgeCount(badges, item.href, pathname)} />
          ))}
        </ul>
        <ul className="mt-auto grid grid-cols-1">
          <NavRow item={MORE_ITEM} pathname={pathname} />
        </ul>
      </nav>

      {/* Named after what it changes to */}
      <button type="button" onClick={() => setTheme(other)} className={rowClass(false)}>
        <Icon name={other === 'dark' ? 'moon' : 'sun'} size="lg" />
        {other === 'dark' ? 'ธีมมืด' : 'ธีมสว่าง'}
      </button>
      {/* A plain link: it only adds ?logout=1 here, in the browser (lib/url-state.ts) */}
      <a href={withLogoutParam(pathname, searchParams.toString())} onClick={pushOnPlainClick} className={rowClass(false)}>
        <Icon name="logout" size="lg" />
        ออกจากระบบ
      </a>
    </aside>
  )
}
