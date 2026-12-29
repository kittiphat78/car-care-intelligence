'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RECORDS, load as loadShared, peek } from '@/lib/data-store'
import { toUserMessage } from '@/lib/errors'
import { reportAppError } from '@/lib/observability'
import { ok, type Result } from '@/lib/result'
import { addDays, startOfBangkokDay, toBangkokDay } from '@/lib/time/bangkok'
import { newestFirst } from '@/features/dashboard/logic'
import { keptPeriod } from '@/features/history/shared'
import type { Expense, Record as AppRecord } from '@/types'
import { listBetween } from './api'
import { nextCarNumber } from './editor'
import { useOutbox, useReloadWhenSent, withOutboxExpenses, withOutboxIncome, type ShownExpense, type ShownRecord } from './outbox'

// The day a record is being added to, for /add: the list beside the form and "คันที่ 9 ของวัน".
// Only that day is asked for, and only once the page is ready: on /add the network is for
// the save (IdlePrefetch).

export interface DayEntries {
  /** Newest first, with what is still on its way; null until loaded */
  records: ShownRecord[] | null
  expenses: ShownExpense[] | null
  error?: string
  /** Number the database will give the next car of the day; null until known */
  nextNumber: number | null
  retrying: boolean
  reload: () => void
}

interface DayRows {
  day: string
  records: Result<AppRecord[]>
  /** null: not asked for */
  expenses: Result<Expense[]> | null
}

const dayKey = (day: string, expenses: boolean) => `${RECORDS}day:${day}${expenses ? '' : ':income'}`

function loadDay(day: string, withExpenses: boolean, fresh: boolean): Promise<DayRows> {
  const start = startOfBangkokDay(day)
  const end = startOfBangkokDay(addDays(day, 1))
  return loadShared(
    dayKey(day, withExpenses),
    async (): Promise<DayRows> => {
      const [records, expenses] = await Promise.all([
        listBetween<AppRecord>('records', start, end, { ascending: false }),
        withExpenses ? listBetween<Expense>('expenses', start, end, { ascending: false }) : null,
      ])
      return { day, records, expenses }
    },
    { keep: (rows) => rows.records.ok && rows.expenses?.ok !== false, fresh },
  )
}

/** What is known already: this day asked for before, or its month opened in ประวัติ */
function keptDay(day: string): DayRows | null {
  const kept = peek<DayRows>(dayKey(day, true)) ?? peek<DayRows>(dayKey(day, false))
  if (kept) return kept
  const month = keptPeriod(Number(day.slice(0, 4)), Number(day.slice(5, 7)))
  if (!month?.records.ok || !month.expenses.ok) return null
  const ofDay = (row: { created_at: string }) => toBangkokDay(row.created_at) === day
  return { day, records: ok(month.records.data.filter(ofDay)), expenses: ok(month.expenses.data.filter(ofDay)) }
}

/** Once the page is ready and the device has nothing better to do */
function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 1500 })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(run, 200)
  return () => clearTimeout(id)
}

/** `withExpenses`: the list is on screen. Phones show no list, only the number of the next car. */
export function useDayEntries(day: string, { withExpenses }: { withExpenses: boolean }): DayEntries {
  const [loaded, setLoaded] = useState<DayRows | null>(() => keptDay(day))
  const [retrying, setRetrying] = useState(false)
  const outbox = useOutbox()
  const latest = useRef(0)

  const load = useCallback(
    async (fresh: boolean) => {
      const call = ++latest.current
      setRetrying(true)
      const next = await loadDay(day, withExpenses, fresh)
      if (call !== latest.current) return
      for (const part of [next.records, next.expenses]) if (part && !part.ok) reportAppError(part.error)
      setLoaded(next)
      setRetrying(false)
    },
    [day, withExpenses],
  )

  useEffect(() => whenIdle(() => void load(false)), [load])
  const reload = useCallback(() => void load(true), [load])
  useReloadWhenSent(reload)

  return useMemo(() => {
    const shown = loaded?.day === day ? loaded : keptDay(day)
    const ofDay = (row: { created_at: string }) => toBangkokDay(row.created_at) === day
    const records = shown?.records.ok ? newestFirst(withOutboxIncome(shown.records.data, outbox, ofDay)) : null
    const expenses = shown?.expenses?.ok
      ? withOutboxExpenses(shown.expenses.data, outbox, ofDay).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
      : null
    const failed = [shown?.records, shown?.expenses].find((part) => part && !part.ok)
    return {
      records,
      expenses,
      error: failed && !failed.ok ? toUserMessage(failed.error) : undefined,
      nextNumber: records && nextCarNumber(records),
      retrying,
      reload,
    }
  }, [loaded, day, outbox, retrying, reload])
}
