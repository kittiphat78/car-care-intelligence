'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { reportAppError } from '@/lib/observability'
import type { Result } from '@/lib/result'
import { getCustomerHistory } from './api'
import type { CustomerHistory } from './types'

export const HISTORY_ROWS = 10

/** Going through the names with the arrow keys asks only for the one they stop at */
const PAUSE_MS = 250
let lastAsked = -Infinity

/**
 * How often a customer came, the totals and the latest records (US-12). Asked again when `version`
 * changes: the plates and the name decide what matches. Not asked while `enabled` is false.
 */
export function useCustomerHistory(customerId: string, version: string, enabled = true) {
  const [history, setHistory] = useState<Result<CustomerHistory> | null>(null)
  const latest = useRef(0)

  const load = useCallback(async () => {
    const request = ++latest.current
    const result = await getCustomerHistory(customerId, HISTORY_ROWS)
    // An older answer that came late
    if (request !== latest.current) return
    if (!result.ok) reportAppError(result.error)
    setHistory(result)
  }, [customerId])

  useEffect(() => {
    if (!enabled) return
    const now = performance.now()
    const soon = now - lastAsked < PAUSE_MS
    lastAsked = now
    const timer = setTimeout(() => void load(), soon ? PAUSE_MS : 0)
    return () => clearTimeout(timer)
  }, [load, version, enabled])

  return { history, reload: load }
}
