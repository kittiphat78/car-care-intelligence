'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { PrefetchKind } from 'next/dist/client/components/router-reducer/router-reducer-types'
import { onForget } from '@/lib/data-store'
import { warmOtherPagesData } from '@/lib/prefetch-data'
import { MORE_ITEM, NAV_ITEMS } from './items'

/** Long enough for the open page to be drawn and its own data to go first */
export const IDLE_PREFETCH_DELAY_MS = 1000

/** Pages that leave the network alone: on /add it is for the save (the dashboard is loaded on the way back) */
const NO_IDLE_PREFETCH = new Set(['/add'])

const MENU_PAGES = [...NAV_ITEMS, MORE_ITEM].map((item) => item.href)

/** The whole page with its data, not only up to its loading screen (an option next/link has as prefetch={true}) */
const WHOLE_PAGE = 'full' as PrefetchKind

/** Somebody is typing. In a search box that is a name or a phone number, which stays on this device (ADR-23) */
const typing = () => {
  const at = document.activeElement
  return (at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement) && at.value !== ''
}
/** Requests name the address they come from, and it holds what was searched for */
const searched = () => new URLSearchParams(window.location.search).has('q')

/**
 * A menu tap should answer in about 0.1 s, less than one trip to the server. So in an idle
 * moment the pages of the menu are loaded ahead, whole and once: Next.js keeps them for
 * staleTimes.static (next.config.ts) and asks nothing for a page it still has. After a save,
 * edit or delete here only the data is loaded again (lib/prefetch-data.ts); a page never shows
 * the copy from before it (upToDate in lib/data-store.ts).
 *
 * Only these six: links in lists are loaded when touched (AppLink). Not on /add, not while
 * somebody types or has searched, not with Data Saver on, nor offline (ADR-29).
 */
export function IdlePrefetch() {
  const pathname = usePathname()
  const router = useRouter()
  /** When each page was loaded ahead */
  const ahead = useRef(new Map<string, number>())

  useEffect(() => {
    if (NO_IDLE_PREFETCH.has(pathname)) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let idle: number | undefined
    let left = false

    const run = () => {
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      if (!navigator.onLine || connection?.saveData || document.hidden || searched()) return
      if (typing()) return document.addEventListener('focusout', soon, { once: true })
      for (const path of MENU_PAGES) {
        if (path === pathname) continue
        if (!ahead.current.has(path)) ahead.current.set(path, Date.now())
        router.prefetch(path, {
          kind: WHOLE_PAGE,
          // Thrown away by router.refresh() (the debts badge after a settle)
          onInvalidate: () => {
            ahead.current.delete(path)
            if (!left) soon()
          },
        })
      }
      warmOtherPagesData(pathname, ahead.current)
    }
    const cancel = () => {
      clearTimeout(timer)
      if (idle !== undefined) window.cancelIdleCallback(idle)
      idle = undefined
    }
    const soon = () => {
      cancel()
      timer = setTimeout(() => {
        // Safari has no requestIdleCallback
        if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(run, { timeout: 5000 })
        else run()
      }, IDLE_PREFETCH_DELAY_MS)
    }

    soon()
    const stopListening = onForget(soon)
    // Back in the app after a while: the pages may have gone out of date
    document.addEventListener('visibilitychange', soon)
    return () => {
      left = true
      cancel()
      stopListening()
      document.removeEventListener('visibilitychange', soon)
      document.removeEventListener('focusout', soon)
    }
  }, [pathname, router])
  return null
}
