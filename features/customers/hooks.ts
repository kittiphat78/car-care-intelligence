'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { reportAppError } from '@/lib/observability'
import { ok, type Result } from '@/lib/result'
import { LOCAL_DRAFT_PREFIX } from '@/features/auth/drafts'
import { loadDirectory } from './shared'
import { CUSTOMERS_KEY, seed, upToDate, type ServerData } from '@/lib/data-store'
import { dropCustomer, keptList } from './memory'
import { customersForTypedPlate, draftSignature, emptyVehicle, plateKey } from './logic'
import type { Customer, CustomerDraft } from './types'

// ── The directory (ADR-23) ───────────────────────────────────────────────────
// Loaded whole and searched in the browser. The last list is kept in memory (lib/data-store.ts)
// so going back from a customer to the list shows it at once while a fresh copy loads, and
// pages asking for it at the same time (e.g. /debts and a prefetch) share one request.

/** `enabled: false` waits (e.g. /add loads the directory only once a plate is being typed) */
export function useCustomerDirectory({ enabled = true, initial = null }: { enabled?: boolean; initial?: ServerData<Result<Customer[]>> | null } = {}) {
  const [result, setResult] = useState<Result<Customer[]> | null>(() => {
    // Opened from the server: its list, kept for the next visit (3e, ADR-31)
    const came = upToDate(CUSTOMERS_KEY, initial)
    if (came?.value.ok) seed(CUSTOMERS_KEY, came.value, came.takenAt)
    const kept = keptList()
    return kept ? ok(kept) : (came?.value ?? null)
  })
  // False while only the list kept from an earlier visit is shown (it may lack a customer just added)
  const [fresh, setFresh] = useState(false)
  const requested = useRef(false)

  /** `again`: a new request, not the one already running (a reload after a change) */
  const load = useCallback(async (again: boolean) => {
    const next = await loadDirectory({ fresh: again })
    if (!next.ok) reportAppError(next.error)
    setResult(next)
    setFresh(true)
  }, [])
  const reload = useCallback(() => load(true), [load])

  /** A customer was deleted here: gone from the list at once, not only when it is loaded again */
  const drop = useCallback((id: string) => {
    dropCustomer(id)
    setResult((now) => (now?.ok ? ok(now.data.filter((c) => c.id !== id)) : now))
  }, [])

  useEffect(() => {
    if (!enabled || requested.current) return
    // Load once per visit; the result arrives after this effect
    requested.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false)
  }, [enabled, load])

  return { result, customers: result?.ok ? result.data : null, fresh, reload, drop }
}

// ── Draft of a new customer (AC-01-5) ────────────────────────────────────────
// In this tab's sessionStorage under the per-account draft prefix, which sign-out clears
// (clearLocalDrafts). Only for new customers: an edit always starts from the saved copy,
// so it can never overwrite a newer change made on another device.

export const customerDraftKey = (userId: string) => `${LOCAL_DRAFT_PREFIX}${userId}:customer`

function readDraft(key: string): CustomerDraft | null {
  try {
    const raw = sessionStorage.getItem(key)
    const value = raw ? (JSON.parse(raw) as CustomerDraft) : null
    if (!value || typeof value.name !== 'string' || !Array.isArray(value.phones) || !Array.isArray(value.vehicles)) return null
    // A draft kept by an earlier version may lack newer fields (model, M013)
    return { ...value, vehicles: value.vehicles.map((v) => ({ ...emptyVehicle(), ...v })) }
  } catch {
    return null
  }
}

/**
 * Form state that survives a reload. `start` is what a new form shows (empty, or filled
 * from the search); a saved draft that differs from it comes back with `restored` set.
 */
export function useCustomerDraft(key: string | null, start: CustomerDraft) {
  const [value, setValue] = useState(start)
  const [restored, setRestored] = useState(false)
  const loaded = useRef(false)
  const startSignature = useRef(draftSignature(start))

  // Read once after mount: storage does not exist while rendering on the server
  useEffect(() => {
    if (key) {
      const saved = readDraft(key)
      if (saved && draftSignature(saved) !== startSignature.current) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setValue(saved)
        setRestored(true)
      }
    }
    loaded.current = true
  }, [key])

  useEffect(() => {
    if (!key || !loaded.current) return
    try {
      if (draftSignature(value) !== startSignature.current) sessionStorage.setItem(key, JSON.stringify(value))
      else sessionStorage.removeItem(key)
    } catch {
      // Storage full or blocked: the form still works, only the draft is not kept
    }
  }, [key, value])

  /** Forget the draft (saved, or the user chose to throw it away) */
  const discard = useCallback(() => {
    if (!key) return
    try {
      sessionStorage.removeItem(key)
    } catch {
      // Nothing kept
    }
  }, [key])

  /** Back to the empty form */
  const reset = useCallback(
    (next: CustomerDraft) => {
      startSignature.current = draftSignature(next)
      setValue(next)
      setRestored(false)
      discard()
    },
    [discard],
  )

  return { value, setValue, restored, discard, reset }
}

// ── Customers of a plate being typed (/add, US-11) ───────────────────────────

export const PLATE_LOOKUP_DELAY_MS = 600

/**
 * Directory customers whose car matches `plate`, once the typing has paused (nothing while
 * typing, nothing for fewer than 3 characters). Never fills anything in by itself.
 */
export function usePlateCustomers(customers: readonly Customer[] | null, plate: string, max = 3): Customer[] {
  const [settled, setSettled] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setSettled(plate), PLATE_LOOKUP_DELAY_MS)
    return () => clearTimeout(timer)
  }, [plate])
  return useMemo(
    () => (customers && settled === plate && plateKey(plate).length >= 3 ? customersForTypedPlate(customers, plate).slice(0, max) : []),
    [customers, settled, plate, max],
  )
}
