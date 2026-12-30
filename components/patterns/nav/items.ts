import type { IconName } from '@/components/ui/Icon'

// Main navigation. The same list feeds BottomNav and SideNav.
export interface NavItem {
  href: string
  label: string
  icon: IconName
  /** The green "+" in the middle of the bottom bar; a button of its own in SideNav */
  isPrimary?: boolean
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/', label: 'ภาพรวม', icon: 'dashboard' },
  { href: '/debts', label: 'ค้างชำระ', icon: 'clock' },
  { href: '/add', label: 'บันทึก', icon: 'plus', isPrimary: true },
  { href: '/history', label: 'ประวัติ', icon: 'history' },
  { href: '/customers', label: 'ลูกค้า', icon: 'users' },
]

/** On phones the icon at the top right of ภาพรวม, on wide screens the foot of the side menu */
export const MORE_ITEM: NavItem = { href: '/more', label: 'เพิ่มเติม', icon: 'more' }

export function isActivePath(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

/** Count shown on a nav badge: up to 9, then "9+" */
export function badgeText(count: number): string {
  return count > 9 ? '9+' : String(count)
}

/**
 * The number to show on a menu item. ภาพรวม says the debts itself, large, so the menu keeps
 * quiet there (owner: what is owed shows in one place only).
 */
export function badgeCount(badges: Partial<Record<string, number>>, href: string, pathname: string): number {
  return pathname === '/' ? 0 : (badges[href] ?? 0)
}

/** Current URL with ?logout=1 added, which opens the sign-out dialog over any page */
export function withLogoutParam(pathname: string, search: string): string {
  const params = new URLSearchParams(search)
  // The customer search can hold a name or a phone number and is kept away from the
  // server (ADR-23); this link is a normal navigation, so leave it out
  if (isActivePath(pathname, '/customers')) params.delete('q')
  params.set('logout', '1')
  return `${pathname}?${params.toString()}`
}
