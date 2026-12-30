import { CUSTOMERS_KEY, DASHBOARD_KEY, UNPAID_KEY, historyKey, known, outdated } from '@/lib/data-store'
import { bangkokParts } from '@/lib/time/bangkok'
import { loadTodayDashboard } from '@/features/dashboard/hooks'
import { loadUnpaidShared } from '@/features/debts/shared'
import { loadHistoryPeriod } from '@/features/history/shared'
import { loadDirectory } from '@/features/customers/shared'

// What each page asks for first, so a tap on a link or an idle moment can start it before
// the page is there (speed work 3c, ADR-29). Every part goes through the shared store, so
// the page joins the request already running, or uses its answer if it arrived a moment
// ago, instead of asking again. Loaded on demand by lib/prefetch-data.ts.

interface Part {
  key: () => string
  load: () => Promise<unknown>
  /** The server page brings it too (its `initial`, ADR-31) */
  inPage: boolean
}

const thisMonth = () => bangkokParts()
const dashboard: Part = { key: () => DASHBOARD_KEY, load: () => loadTodayDashboard(), inPage: true }
const unpaid: Part = { key: () => UNPAID_KEY, load: () => loadUnpaidShared(), inPage: true }
const directory: Part = { key: () => CUSTOMERS_KEY, load: () => loadDirectory(), inPage: true }
const history: Part = {
  key: () => historyKey(thisMonth().year, thisMonth().month),
  load: () => loadHistoryPeriod(thisMonth().year, thisMonth().month),
  inPage: true,
}

/** The pages worth warming; /add and /more show nothing to load first */
export const PAGE_PARTS: Readonly<Record<string, readonly Part[]>> = {
  '/': [dashboard],
  // The phone numbers of its call buttons come from the directory, which the page does not bring
  '/debts': [unpaid, { ...directory, inPage: false }],
  // The month the page opens on; the rest of the year follows once it is open
  '/history': [history],
  '/customers': [directory],
}

/** Start loading `path`'s data */
export function warmPage(path: string): void {
  warmParts(PAGE_PARTS[path] ?? [])
}

function warmParts(parts: readonly Part[]): void {
  for (const part of parts) {
    part.load().catch(() => {
      // The page asks again when it opens and shows the error there
    })
  }
}

/**
 * An idle moment: what the other tabs show first, if it is not kept, on its way, or in the
 * page itself. `ahead` says when each page was loaded ahead (Date.now()): it brings its
 * data along, which is good until something it is made from is changed here.
 */
export function warmOtherPages(current: string, ahead: ReadonlyMap<string, number>): void {
  for (const [path, parts] of Object.entries(PAGE_PARTS)) {
    if (path === current) continue
    const at = ahead.get(path)
    warmParts(parts.filter(({ key, inPage }) => !known(key()) && (!inPage || at === undefined || outdated(key(), at))))
  }
}
