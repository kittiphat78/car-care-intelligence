import { Suspense, type ReactNode } from 'react'
import { StatusBar } from '@/components/patterns/StatusBar'
import { BottomNav } from './BottomNav'
import { IdlePrefetch } from './IdlePrefetch'
import { SideNav } from './SideNav'

// Frame of every signed-in page: skip link, status bar, BottomNav (< 1000px) or SideNav
// (≥ 1000px), and <main id="main">. A page fills main from edge to edge: its PageHeader draws
// the shop across the whole width and its PageBody keeps the content inside the margins.

export interface AppShellProps {
  children: ReactNode
  /** Dialogs opened by URL (?logout=1 …); passed in because they belong to features */
  dialogs?: ReactNode
  badges?: Partial<Record<string, number>>
}

export function AppShell({ children, dialogs, badges }: AppShellProps) {
  return (
    <>
      <a
        href="#main"
        className="focus-ring sr-only z-60 rounded-md bg-surface px-4 py-3 text-body font-semibold text-link focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        ข้ามไปเนื้อหา
      </a>
      {/* overflow-x-clip: nothing wider than the screen can make the whole page slide sideways */}
      <div className="min-h-dvh overflow-x-clip text-text lg:pl-(--size-sidebar)">
        {/* iPhone: the page goes up behind the clock; keep green there so it can be read */}
        <div aria-hidden="true" className="sticky top-0 z-30 h-[env(safe-area-inset-top,0px)] bg-wall md:bg-shop-roof" />
        <StatusBar />
        <main id="main" tabIndex={-1} className="pb-(--size-nav-bottom) outline-none lg:pb-0">
          {children}
        </main>
      </div>
      <Suspense fallback={null}>
        <SideNav badges={badges} />
      </Suspense>
      <BottomNav badges={badges} />
      <IdlePrefetch />
      {dialogs}
    </>
  )
}
