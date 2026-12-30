// The data the signed-in screens share, kept in this tab's memory (ADR-29).
//
// - A screen shows what is kept at once and asks for a fresh copy behind it.
// - Screens (or a prefetch and a screen) asking for the same key at the same time share
//   one request: /debts opened while the dashboard is loading the unpaid list waits for
//   that request instead of sending its own. An answer that arrived in the last few seconds
//   (a prefetch on the tap that opened the page, ADR-29) is used without asking again.
// - Never written to storage (ADR-26). Sign-out forgets everything: the next person on a
//   shared phone must not see it. A save, edit, delete or settle forgets every copy made
//   from the records (keys starting with "records:"), so no screen shows a list without
//   the change.
//
// Keys say what the data is made from: "records:…" (income and expenses) or "customers:…".

interface Entry {
  value?: unknown
  /** The request this key is waiting for, shared by everyone who asks meanwhile */
  pending?: Promise<unknown>
  /** Which request may write the value: only the latest one started for this key */
  request: number
  /** When the kept answer arrived (performance.now()); not set for a value put by hand */
  at?: number
}

/** An answer this recent is used as it is: it came from a prefetch on the way to the page */
export const RECENT_MS = 3000

const entries = new Map<string, Entry>()
let requests = 0
/** When keys were last forgotten (Date.now()), by the prefix they were forgotten with */
const forgotten = new Map<string, number>()
const forgetListeners = new Set<() => void>()

/** What is kept for `key`, if anything */
export function peek<T>(key: string): T | undefined {
  return entries.get(key)?.value as T | undefined
}

/** Something is kept for `key` or on its way */
export function known(key: string): boolean {
  const entry = entries.get(key)
  return !!entry && (entry.value !== undefined || entry.pending !== undefined)
}

export interface LoadOptions<T> {
  /** Whether a result is worth showing next time (a failure is not) */
  keep?: (value: T) => boolean
  /**
   * A new request even when one is running or an answer just arrived: the data changed
   * after that one started (a realtime change, ⟳, a reload after an edit)
   */
  fresh?: boolean
}

/**
 * Ask for `key`. Unless `fresh`, joins the request already running for it, or gives an
 * answer that arrived less than RECENT_MS ago without asking again. The answer is
 * kept only if no newer request was started and the key was not forgotten meanwhile, so a
 * slow, older answer never replaces a newer one.
 */
export function load<T>(key: string, fetcher: () => Promise<T>, { keep = () => true, fresh = false }: LoadOptions<T> = {}): Promise<T> {
  const entry = entries.get(key)
  if (entry && !fresh) {
    if (entry.pending) return entry.pending as Promise<T>
    if (entry.at !== undefined && performance.now() - entry.at < RECENT_MS) return Promise.resolve(entry.value as T)
  }
  const request = ++requests
  const settle = (value?: { value: T }) => {
    const current = entries.get(key)
    if (current?.request !== request) return
    if (value && keep(value.value)) entries.set(key, { value: value.value, request, at: performance.now() })
    else entries.set(key, { ...current, pending: undefined })
  }
  const pending = fetcher().then(
    (value) => {
      settle({ value })
      return value
    },
    (error: unknown) => {
      settle()
      throw error
    },
  )
  entries.set(key, { value: entry?.value, at: entry?.at, pending, request })
  return pending
}

/** Data a server page loaded is this fresh at most to be used without asking again (clocks of phone and server may differ) */
export const SERVER_FRESH_MS = 5000

/**
 * Keep what a server page loaded for `key` (3e, ADR-31). `takenAt` is the server's
 * Date.now() when it asked. Browser only: on the server this module is shared by every
 * request and must stay empty. Something kept here already wins (it is at least as
 * new: a page from the router's cache can be minutes old). The server copy counts as a
 * fresh answer (no second request when the page opens) only if it was taken a moment ago.
 */
export function seed<T>(key: string, value: T, takenAt: number): void {
  if (typeof window === 'undefined' || outdated(key, takenAt)) return
  const entry = entries.get(key)
  if (entry?.value !== undefined) return
  const fresh = Math.abs(Date.now() - takenAt) < SERVER_FRESH_MS
  entries.set(key, { value, pending: entry?.pending, request: entry?.request ?? ++requests, at: fresh ? performance.now() : undefined })
}

/** Replace what is kept (e.g. a customer deleted from the kept list). A request running for it no longer writes. */
export function put<T>(key: string, value: T): void {
  entries.set(key, { value, request: ++requests })
}

/** Forget the keys starting with `prefix`, or everything (sign-out). Answers still on their way are not kept. */
export function forget(prefix = ''): void {
  for (const key of [...entries.keys()]) if (key.startsWith(prefix)) entries.delete(key)
  if (typeof window === 'undefined') return
  forgotten.set(prefix, Date.now())
  for (const listener of [...forgetListeners]) listener()
}

/** Called after each forget(): the menu's pages can be made ready again (IdlePrefetch) */
export function onForget(listener: () => void): () => void {
  forgetListeners.add(listener)
  return () => {
    forgetListeners.delete(listener)
  }
}

/** `key` was forgotten after `takenAt` (Date.now()): a copy from then lacks a change made here */
export function outdated(key: string, takenAt: number): boolean {
  for (const [prefix, at] of forgotten) if (key.startsWith(prefix) && takenAt < at) return true
  return false
}

/**
 * What came with a page, or null if something it is made from was changed here since. A page
 * loaded ahead or visited before a save opens from the browser's copy, and must not show the
 * list as it was before that save, not even for the moment the fresh copy takes.
 */
export function upToDate<T>(key: string, initial: ServerData<T> | null): ServerData<T> | null {
  return initial && !outdated(key, initial.takenAt) ? initial : null
}

/** A Result worth keeping */
export const isOk = (result: { ok: boolean }) => result.ok

// ── Keys ──
/** Prefix of everything made from income and expense rows */
export const RECORDS = 'records:'
export const UNPAID_KEY = 'records:unpaid'
export const DASHBOARD_KEY = 'records:dashboard'
export const historyKey = (year: number, month: number) => `records:history:${year}:${month}`
export const CUSTOMERS_KEY = 'customers:list'

/** What a server page loaded, for the screen to show at once and keep (seed) */
export interface ServerData<T> {
  value: T
  /** The server's Date.now() when it asked */
  takenAt: number
}
