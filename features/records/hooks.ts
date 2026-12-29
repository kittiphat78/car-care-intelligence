'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { LOCAL_DRAFT_PREFIX } from '@/features/auth/drafts'
import { load, peek } from '@/lib/data-store'
import { bangkokToday } from '@/lib/time/bangkok'
import { reportAppError } from '@/lib/observability'
import type { Result } from '@/lib/result'
import type { RecordType } from '@/types'
import { countVisitsByPlate, listCustomerNames } from './api'
import { recentPriceKey, recordPlate, withRecentPrice, type RecentPrices } from './editor'

// ── Draft (UF-REC-05) ────────────────────────────────────────────────────────
// Kept in this tab's sessionStorage, per account and per form, so a reload or
// pull-to-refresh does not lose what was typed. Cleared on save, "ล้างฟอร์ม" and sign-out.

export const draftKey = (userId: string, form: string) => `${LOCAL_DRAFT_PREFIX}${userId}:${form}`

function readDraft<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

/** The fields of `current` that are no longer empty */
function filledFields<T extends object>(current: T, empty: T): Partial<T> {
  return Object.fromEntries(Object.entries(current).filter(([k, v]) => v !== empty[k as keyof T])) as Partial<T>
}

export function useDraft<T extends object>(key: string, empty: T, isDirty: (value: T) => boolean) {
  const [value, setValue] = useState<T>(empty)
  const [restored, setRestored] = useState(false)
  const loaded = useRef(false)

  // Read once after mount: storage does not exist during server rendering
  useEffect(() => {
    const saved = readDraft<T>(key)
    if (saved && isDirty({ ...empty, ...saved })) {
      // Anything typed before the page was ready (D-08) is newer than the draft
      setValue((current) => ({ ...empty, ...saved, ...filledFields(current, empty) }))
      setRestored(true)
    }
    loaded.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    if (!loaded.current) return
    try {
      if (isDirty(value)) sessionStorage.setItem(key, JSON.stringify(value))
      else sessionStorage.removeItem(key)
    } catch {
      // Storage full or blocked: the form still works, only the draft is not kept
    }
  }, [key, value, isDirty])

  const reset = useCallback(
    (next: T = empty) => {
      setValue(next)
      setRestored(false)
    },
    [empty],
  )

  /** Fill the form again with values from elsewhere (a row the database refused, ADR-30) */
  const restore = useCallback((next: T) => {
    setValue(next)
    setRestored(true)
  }, [])

  return { value, setValue, restored, reset, restore }
}

// ── Recent customers (AC-09-1) ───────────────────────────────────────────────
// Same localStorage key as v1, so names already on the device stay.

const RECENT_KEY = 'recentCustomers'
const RECENT_LIMIT = 30

export function useRecentCustomers() {
  const [names, setNames] = useState<string[]>([])

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(stored)) setNames(stored.filter((n): n is string => typeof n === 'string'))
    } catch {
      // Unreadable list: start empty
    }
  }, [])

  const remember = useCallback((name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    setNames((prev) => {
      const next = [trimmed, ...prev.filter((n) => n !== trimmed)].slice(0, RECENT_LIMIT)
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      } catch {
        // Not saved for next time; nothing else depends on it
      }
      return next
    })
  }, [])

  return { names, remember }
}

// ── Recent prices (QA SUG-01) ────────────────────────────────────────────────
// On this device only, like recent customers: prices are not private, and each phone
// tends to record the same kinds of jobs.

const PRICES_KEY = 'recentPrices'

export function useRecentPrices() {
  const [prices, setPrices] = useState<RecentPrices>({})

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(PRICES_KEY) ?? '{}')
      if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
        const clean = Object.fromEntries(
          Object.entries(stored).flatMap(([key, list]) =>
            Array.isArray(list) ? [[key, list.filter((p): p is number => Number.isInteger(p) && p > 0)]] : [],
          ),
        )
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPrices(clean)
      }
    } catch {
      // Unreadable: start empty
    }
  }, [])

  const forJob = useCallback((type: RecordType, carType: string | null) => prices[recentPriceKey(type, carType)] ?? [], [prices])

  const remember = useCallback((type: RecordType, carType: string | null, price: number) => {
    setPrices((prev) => {
      const next = withRecentPrice(prev, recentPriceKey(type, carType), price)
      try {
        localStorage.setItem(PRICES_KEY, JSON.stringify(next))
      } catch {
        // Not kept for next time; nothing else depends on it
      }
      return next
    })
  }, [])

  return { forJob, remember }
}

// ── Customer names in use (QA DEF-02) ────────────────────────────────────────
// Kept in the shared store under "records:", so a save forgets them and the next
// form asks again (lib/data-store.ts).

const NAMES_KEY = 'records:customer-names'

/** Names on income records, most used first; empty until loaded (or when loading failed) */
export function useKnownCustomerNames(enabled: boolean): readonly string[] {
  const [names, setNames] = useState<readonly string[]>(() => {
    const kept = peek<Result<string[]>>(NAMES_KEY)
    return kept?.ok ? kept.data : []
  })
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    void load(NAMES_KEY, () => listCustomerNames(bangkokToday()), { keep: (r) => r.ok }).then((result) => {
      if (cancelled) return
      if (result.ok) setNames(result.data)
      else reportAppError(result.error)
    })
    return () => {
      cancelled = true
    }
  }, [enabled])
  return names
}

// ── Visits of a plate (AC-08-1) ──────────────────────────────────────────────

export const VISIT_LOOKUP_DELAY_MS = 600

/** Earlier visits of this plate (0: never came); null while typing, for short plates, or if the lookup fails */
export function usePlateVisits(plate: string): number | null {
  const [result, setResult] = useState<{ plate: string; count: number | null }>({ plate: '', count: null })
  // As saved (no spaces or dashes), so "กล 6166" counts the visits of "กล6166" (QA DEF-02/04)
  const key = recordPlate(plate)

  useEffect(() => {
    if (key.length < 3) return
    let cancelled = false
    const timer = setTimeout(async () => {
      const visits = await countVisitsByPlate(key)
      if (!cancelled) setResult({ plate: key, count: visits.ok ? visits.data : null })
    }, VISIT_LOOKUP_DELAY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key])

  return key.length >= 3 && result.plate === key ? result.count : null
}

// ── One request id per save (M004) ───────────────────────────────────────────
// Pressing save again, or retrying after an error, with the same data reuses the id,
// so the database cannot store the record twice (AC-06-1).

export function useRequestId() {
  const pending = useRef<{ key: string; id: string } | null>(null)
  const idFor = useCallback((payload: unknown) => {
    const key = JSON.stringify(payload)
    if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() }
    return pending.current.id
  }, [])
  const clear = useCallback(() => {
    pending.current = null
  }, [])
  return { idFor, clear }
}

// ── Just-saved record (RecordRow highlight, component-specifications.md §3.4) ──
// /add remembers the request id it saved; the dashboard highlights the row with that id
// once, then forgets it.

const LAST_SAVED_KEY = 'car-care-last-saved'

export function rememberLastSaved(requestId: string): void {
  try {
    sessionStorage.setItem(LAST_SAVED_KEY, requestId)
  } catch {
    // Only the highlight is lost
  }
}

export function takeLastSaved(): string | null {
  try {
    const id = sessionStorage.getItem(LAST_SAVED_KEY)
    sessionStorage.removeItem(LAST_SAVED_KEY)
    return id
  } catch {
    return null
  }
}
