'use client'

import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { keptPeriod, loadHistoryPeriod, type PeriodData } from '../shared'
import { historyKey, seed, upToDate, type ServerData } from '@/lib/data-store'
import { useOutbox, useReloadWhenSent, withOutboxExpenses, withOutboxIncome, type OutboxSnapshot } from '@/features/records/outbox'
import { liveUrlWith, pushUrl, replaceUrl } from '@/lib/url-state'
import { guardLeaving } from '@/lib/leave-guard'
import { cn } from '@/lib/cn'
import { useKeepEarlyTyping } from '@/lib/use-early-typing'
import { useMediaQuery } from '@/lib/use-media-query'
import { bangkokParts } from '@/lib/time/bangkok'
import { toUserMessage } from '@/lib/errors'
import { reportAppError } from '@/lib/observability'
import { Button } from '@/components/ui/Button'
import { formatBaht } from '@/components/ui/CountUp'
import { SkeletonGroup, SkeletonRow } from '@/components/ui/Skeleton'
import { Tabs, tabId, tabPanelId } from '@/components/ui/Tabs'
import { ErrorState } from '@/components/patterns/EmptyState'
import { dayName } from '@/features/dashboard/logic'
import { EditRecordDialog } from '@/features/records/components/EditRecordDialog'
import { DiscardQuestion } from '@/features/records/components/edit/EditParts'
import type { EditTarget } from '@/features/records/editor'
import { useEditParam } from '@/features/records/useEditParam'
import type { Expense, Record as AppRecord } from '@/types'
import {
  activeFilterCount,
  customerShares,
  filterExpenses,
  filterIncome,
  filtersQuery,
  groupByDay,
  filterParams,
  groupsTotal,
  movedTo,
  panelFilterCount,
  parseFilters,
  periodChoices,
  type DayGroup,
  type HistoryFilters,
  type PeriodView,
} from '../logic'
import { ExportDialog } from './ExportDialog'
import { HistoryFrame } from './HistoryFrame'
import { ExportButton, FilterPanel, SearchTools } from './HistoryTools'
import { MonthSelect } from './MonthSelect'
import { PeriodPane } from './PeriodPane'
import { PeriodTotal } from './PeriodTotal'
import { RecordDetail } from './RecordDetail'
import { BESIDE, Elsewhere, NothingFound, RecordList } from './RecordList'

// screen-specifications.md §5 — /history. Everything that changes the view is in the URL,
// changed in the browser only (lib/url-state.ts) so a filter or tab shows at once. This file
// keeps the data and the choices; HistoryFrame draws the page and says what goes where.

const SEARCH_DELAY_MS = 250
const EARLIEST_YEAR = 2023

const covers = (d: PeriodData | null, year: number, month: number): d is PeriodData =>
  !!d && d.year === year && (d.month === 0 || d.month === month)

/** The period with the rows still on their way that fall in it (ADR-30) */
function periodWithOutbox(data: PeriodData | null, outbox: OutboxSnapshot): PeriodData | null {
  if (!data || (outbox.items.length === 0 && outbox.changes.length === 0)) return data
  const inPeriod = (row: { created_at: string }) => {
    const at = bangkokParts(new Date(row.created_at))
    return at.year === data.year && (data.month === 0 || at.month === data.month)
  }
  return {
    ...data,
    records: data.records.ok ? { ok: true, data: withOutboxIncome(data.records.data, outbox, inPeriod) } : data.records,
    expenses: data.expenses.ok ? { ok: true, data: withOutboxExpenses(data.expenses.data, outbox, inPeriod) } : data.expenses,
  }
}

export function HistoryScreen({ initial = null }: { initial?: ServerData<PeriodData> | null } = {}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const filterKey = filterParams(searchParams)
  const filters = useMemo(() => parseFilters(new URLSearchParams(filterKey)), [filterKey])
  const view: PeriodView = searchParams.get('view') === 'cust' ? 'cust' : 'cal'
  const now = bangkokParts()
  const years = useMemo(() => Array.from({ length: now.year - EARLIEST_YEAR + 1 }, (_, i) => now.year - i), [now.year])

  // ── URL ──
  const setFilters = useCallback(
    (patch: Partial<HistoryFilters>) => {
      // One day is chosen among the rows of the moment: anything else that changes shows them all
      const next = { ...filters, ...patch, day: patch.day ?? '' }
      const params = new URLSearchParams(filtersQuery(next))
      // Keep the view and dialogs that are open (edit/export), read from the address as it is now: the
      // search is written after a typing pause, and a dialog opened in that pause is not in
      // the params of the last render (it closed again on slow phones, lib/url-state.ts)
      const live = new URLSearchParams(window.location.search)
      for (const key of ['view', 'edit', 'export']) {
        const value = live.get(key)
        if (value !== null) params.set(key, value)
      }
      const query = params.toString()
      replaceUrl(query ? `${pathname}?${query}` : pathname)
    },
    [filters, pathname],
  )
  const setView = useCallback((next: PeriodView) => replaceUrl(liveUrlWith({ view: next === 'cust' ? next : null })), [])
  // A row changed in the card beside the list and not saved yet: ask before it is closed
  const unsaved = useRef(false)
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null)
  const setUnsaved = useCallback((dirty: boolean) => {
    unsaved.current = dirty
  }, [])
  const leave = useCallback((go: () => void) => {
    if (unsaved.current) setLeaving({ go })
    else go()
  }, [])
  useEffect(
    () =>
      guardLeaving((go) => {
        if (unsaved.current) setLeaving({ go })
        return unsaved.current
      }),
    [],
  )
  const goTo = (period: Pick<HistoryFilters, 'year' | 'month'>) => leave(() => setFilters(movedTo(filters, period)))

  // Search: type freely, update the URL after a short pause (UF-HIST-01)
  const [query, setQuery] = useState(filters.q)
  // Typed before React took over the page the server sent with the month (D-08, ADR-31)
  const rootRef = useRef<HTMLDivElement>(null)
  useKeepEarlyTyping(rootRef, { 'history-search': setQuery })
  const lastPushed = useRef(filters.q)
  useEffect(() => {
    if (query === lastPushed.current) return
    const timer = setTimeout(() => {
      lastPushed.current = query
      setFilters({ q: query })
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query, setFilters])

  // ── Data: the month shown first, then the rest of its year (Phase A P2) ──
  // A month is ~1/12 of the rows to download and draw. The whole year follows, so another
  // month of it shows with no wait and the export can count rows. It is kept aside: the
  // month on screen stays as it is (swapping in the year would draw every row again).
  // Back on this tab: the month and year kept for this view at once, a fresh copy right
  // after (lib/data-store.ts)
  const [shown, setShown] = useState<PeriodData | null>(() => {
    // Opened from the server: the month it loaded, kept for the next visit (3e, ADR-31)
    const key = historyKey(filters.year, filters.month)
    const came = initial && historyKey(initial.value.year, initial.value.month) === key ? upToDate(key, initial) : null
    const fromServer = came?.value ?? null
    if (came && came.value.records.ok && came.value.expenses.ok) seed(key, came.value, came.takenAt)
    return keptPeriod(filters.year, filters.month) ?? keptPeriod(filters.year, 0) ?? fromServer
  })
  const [year, setYear] = useState<PeriodData | null>(() => keptPeriod(filters.year, 0) ?? null)
  const latestLoad = useRef(0)
  /** `fresh`: not a request already running (it may have started before an edit) */
  const load = useCallback(async (y: number, m: number, fresh: boolean) => {
    const id = ++latestLoad.current
    const get = async (month: number): Promise<PeriodData | null> => {
      const data = await loadHistoryPeriod(y, month, { fresh })
      if (id !== latestLoad.current) return null
      for (const part of [data.records, data.expenses]) if (!part.ok) reportAppError(part.error)
      return data
    }
    if (m !== 0) {
      const month = await get(m)
      if (!month) return
      setShown(month)
      if (!month.records.ok || !month.expenses.ok) return
    }
    const all = await get(0)
    if (!all) return
    if (all.records.ok && all.expenses.ok) setYear(all)
    if (m === 0) setShown(all)
  }, [])
  // Load on arrival and for another year; another month of the year already here needs nothing
  const have = useRef({ shown, year })
  useEffect(() => {
    have.current = { shown, year }
  })
  const arrived = useRef(false)
  useEffect(() => {
    const { shown: s, year: y } = have.current
    if (arrived.current && (covers(s, filters.year, filters.month) || covers(y, filters.year, filters.month))) return
    arrived.current = true
    void load(filters.year, filters.month, false)
  }, [filters.year, filters.month, load])
  const reload = useCallback(() => void load(filters.year, filters.month, true), [load, filters.year, filters.month])
  useReloadWhenSent(reload)

  // Rows still on their way show in the period they belong to (ADR-30)
  const outbox = useOutbox()
  const shownView = useMemo(() => periodWithOutbox(shown, outbox), [shown, outbox])
  const yearView = useMemo(() => periodWithOutbox(year, outbox), [year, outbox])

  // The month on screen while it covers the view, else the year (another month of it)
  const current = covers(shownView, filters.year, filters.month) ? shownView : covers(yearView, filters.year, filters.month) ? yearView : null
  const records = useMemo(() => (current?.records.ok ? current.records.data : []), [current])
  const expenses = useMemo(() => (current?.expenses.ok ? current.expenses.data : []), [current])
  // The edit dialog may name a row of another month (a link, the back button)
  const fullYear = yearView?.year === filters.year ? yearView : null
  const editIncome = useMemo(() => (fullYear?.records.ok ? fullYear.records.data : records), [fullYear, records])
  const editExpenses = useMemo(() => (fullYear?.expenses.ok ? fullYear.expenses.data : expenses), [fullYear, expenses])
  const side = filters.tab === 'income' ? current?.records : current?.expenses
  const loading = !current
  const failed = side && !side.ok ? side : null

  const edit = useEditParam({ income: editIncome, expenses: editExpenses, ready: !loading })
  const exportOpen = searchParams.get('export') === '1'
  const exportOpenedHere = useRef(false)

  function toggleExport(open: boolean) {
    const params = new URLSearchParams(searchParams.toString())
    if (open) {
      exportOpenedHere.current = true
      params.set('export', '1')
      pushUrl(`${pathname}?${params.toString()}`)
    } else if (exportOpenedHere.current) {
      exportOpenedHere.current = false
      window.history.back()
    } else {
      params.delete('export')
      const q = params.toString()
      replaceUrl(q ? `${pathname}?${q}` : pathname)
    }
  }

  const search = (q: string) => {
    setQuery(q)
    lastPushed.current = q
  }
  const clearSearch = () => {
    search('')
    setFilters({ q: '' })
  }
  const clearPanel = () => setFilters({ from: '', to: '', job: 'all' })
  const panelId = useId()
  const [panelOpen, setPanelOpen] = useState(panelFilterCount(filters) > 0)

  // ── The list ──
  // A month of rows (a year with "ทั้งปี") is the slow part of a tap: the tab, the filters
  // and the summary change first and the rows follow (useDeferredValue), dimmed until
  // they do (and cannot be tapped: the rows may still be those of the other tab). The first
  // render shows the skeleton, so a year kept from the last visit does not hold up the page.
  const listFilters = useDeferredValue(filters)
  const listData = useDeferredValue(current, null)
  const listStale = !loading && (listFilters !== filters || listData !== current)
  const listRecords = useMemo(() => (listData?.records.ok ? listData.records.data : []), [listData])
  const income = listFilters.tab === 'income'
  const found: ReadonlyArray<DayGroup<AppRecord | Expense>> = useMemo(
    () => (income ? groupByDay(filterIncome(listRecords, listFilters)) : groupByDay(filterExpenses(listData?.expenses.ok ? listData.expenses.data : [], listFilters))),
    [income, listRecords, listData, listFilters],
  )
  // The day chosen in the calendar; the calendar itself keeps showing the others
  const groups = useMemo(() => (listFilters.day ? found.filter((g) => g.day === listFilters.day) : found), [found, listFilters.day])
  const counted = useMemo(() => groupsTotal(groups), [groups])
  // What the search would find in the rest of the year; not known until the year is here
  const elsewhere = useMemo(() => {
    if (!listFilters.q || listFilters.month === 0) return null
    const all = income ? fullYear?.records : fullYear?.expenses
    if (!all?.ok) return null
    const wide = { ...listFilters, month: 0 }
    const count = income ? filterIncome(all.data as AppRecord[], wide).length : filterExpenses(all.data as Expense[], wide).length
    return count - groupsTotal(found).count
  }, [income, listFilters, fullYear, found])
  // The list starts again from the top for other filters (a new key), not when a row is saved
  const listKey = JSON.stringify(listFilters)

  // Whose cars the income of the whole period came from, whatever is searched for
  const customers = useMemo(() => (current?.records.ok ? customerShares(records, filters.month) : null), [current, records, filters.month])
  const latestDated = useMemo(() => {
    if (yearView?.year !== now.year) return 0
    const newest = [yearView.records, yearView.expenses].map((side) => (side.ok && side.data[0] ? bangkokParts(side.data[0].created_at).month : 0))
    return Math.max(...newest)
  }, [yearView, now.year])

  // ── One row ──
  // Beside the list where there is room, in the edit sheet on phones. Kept by id: a deleted
  // row, or one of another tab or month, closes by itself
  const beside = useMediaQuery(BESIDE)
  const [picked, setPicked] = useState<{ kind: EditTarget['kind']; id: string; byKey: boolean } | null>(null)
  const pickedRow = useMemo((): EditTarget | null => {
    if (!picked || picked.kind !== filters.tab) return null
    if (picked.kind === 'income') {
      const row = records.find((r) => r.id === picked.id)
      return row ? { kind: 'income', row } : null
    }
    const row = expenses.find((e) => e.id === picked.id)
    return row ? { kind: 'expense', row } : null
  }, [picked, filters.tab, records, expenses])
  const opener = useRef<HTMLElement | null>(null)
  const closeRow = useCallback(
    () =>
      leave(() => {
        setPicked(null)
        if (opener.current?.isConnected) opener.current.focus({ preventScroll: true })
        opener.current = null
      }),
    [leave],
  )
  const openRow = (id: string) => {
    if (!beside) return edit.open(filters.tab, id)
    const from = document.activeElement
    const byKey = !!from?.matches(':focus-visible')
    leave(() => {
      if (pickedRow?.row.id === id) return setPicked(null)
      opener.current = from instanceof HTMLElement ? from : null
      setPicked({ kind: filters.tab, id, byKey })
    })
  }
  // A handler that keeps its identity, so the memoised list skips the urgent render
  const latestOpen = useRef(openRow)
  useEffect(() => {
    latestOpen.current = openRow
  })
  const openFromList = useCallback((id: string) => latestOpen.current(id), [])
  // Not under the edit sheet, which opens here only for an edit that failed ("แก้อีกครั้ง") or a link
  const rowOpen = beside && pickedRow !== null && !edit.target
  useEffect(() => {
    if (!rowOpen) return
    const onKey = (e: KeyboardEvent) => {
      // Escape in the search empties it, in a dialog it closes the dialog
      const inSearch = e.target instanceof HTMLInputElement && !e.target.closest('[data-edit-card]')
      if (e.key !== 'Escape' || e.defaultPrevented || inSearch || document.querySelector('dialog[open]')) return
      // Used up: or the same press would close the question it may open
      e.preventDefault()
      closeRow()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rowOpen, closeRow])

  const exportDefault = { year: filters.year, month: filters.month === 0 ? (filters.year === now.year ? now.month : 12) : filters.month }
  const ready = !loading && listData !== null
  const panelCount = panelFilterCount(filters)
  const narrowed = activeFilterCount(listFilters) > 0

  let list
  if (failed) list = <ErrorState title="โหลดประวัติไม่สำเร็จ" message={toUserMessage(failed.error)} onRetry={reload} className="py-10" />
  else if (!ready)
    list = (
      <SkeletonGroup label="กำลังโหลดประวัติ" className="divide-y divide-border px-(--page-gutter) md:px-5">
        {Array.from({ length: 6 }, (_, i) => (
          <SkeletonRow key={i} />
        ))}
      </SkeletonGroup>
    )
  else
    list = (
      <>
        {/* How much the search and the filters found: the total above stays the whole period's
            (QA DEF-08). Read aloud when it changes */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 px-(--page-gutter) md:px-5">
          <div aria-live="polite">
            {groups.length > 0 && narrowed && (
              <p className="py-2 text-body font-semibold text-text">
                พบ {counted.count.toLocaleString('en-US')} รายการ รวม {formatBaht(income ? counted.total : -counted.total)}
              </p>
            )}
            {listFilters.day && <span className="sr-only">แสดงเฉพาะ {dayName(listFilters.day)}</span>}
          </div>
          {groups.length > 0 && panelFilterCount(listFilters) > 0 && (
            <Button variant="ghost" leadingIcon="x" onClick={clearPanel} className="-mr-3 ml-auto">
              ล้างตัวกรอง
            </Button>
          )}
        </div>
        {groups.length > 0 && !!elsewhere && (
          <div className="px-(--page-gutter) pb-3 md:px-5">
            <Elsewhere year={listFilters.year} count={elsewhere} onYear={() => goTo({ year: filters.year, month: 0 })} />
          </div>
        )}
        {groups.length > 0 && listFilters.day && (
          <Button variant="ghost" onClick={() => setFilters({ day: '' })} className="w-full md:mr-2 md:w-auto md:self-end">
            ดูทั้งเดือน
          </Button>
        )}
        {/* inert while it catches up: a tap on a row of the other tab must not open it */}
        <div
          key={listKey}
          data-history-list=""
          aria-busy={listStale || undefined}
          inert={listStale || undefined}
          className={cn('transition-opacity duration-150 md:relative md:min-h-0 md:flex-1 md:scroll-pt-12 md:overflow-auto md:overscroll-contain md:rounded-b-xl md:[scrollbar-width:thin]', listStale && 'opacity-60')}
        >
          {groups.length > 0 ? (
            <RecordList kind={listFilters.tab} groups={groups as DayGroup<AppRecord>[] | DayGroup<Expense>[]} chosen={rowOpen ? pickedRow.row.id : null} onOpen={openFromList} />
          ) : (
            <NothingFound
              filters={listFilters}
              filtered={panelFilterCount(listFilters) > 0}
              elsewhere={elsewhere}
              onYear={() => goTo({ year: filters.year, month: 0 })}
              onClearSearch={clearSearch}
              onClear={clearPanel}
            />
          )}
        </div>
      </>
    )

  return (
    <HistoryFrame
      rootRef={rootRef}
      alone={!!failed}
      month={<MonthSelect value={filters} choices={periodChoices(now, EARLIEST_YEAR, filters, latestDated)} onChange={goTo} />}
      total={<PeriodTotal on="wall" filters={filters} records={current?.records} expenses={current?.expenses} />}
      tools={
        <SearchTools
          income={filters.tab === 'income'}
          query={query}
          onQuery={setQuery}
          count={panelCount}
          open={panelOpen}
          onToggle={() => setPanelOpen((v) => !v)}
          panelId={panelId}
          onExport={() => toggleExport(true)}
        />
      }
      head={
        <>
          <div className="flex flex-wrap items-center gap-2 md:gap-x-4">
            <PeriodTotal on="card" filters={filters} records={current?.records} expenses={current?.expenses} />
            <Tabs
              idBase="history"
              label="ประเภทรายการ"
              value={filters.tab}
              onChange={(tab) => leave(() => setFilters({ tab, job: 'all' }))}
              tabs={[
                { value: 'income', label: 'รายรับ' },
                { value: 'expense', label: 'รายจ่าย' },
              ]}
              className="flex-1 whitespace-nowrap max-md:[&>*]:px-1 lg:min-w-58 lg:flex-none"
            />
            <ExportButton onClick={() => toggleExport(true)} className="px-3! md:hidden" />
          </div>
          <FilterPanel id={panelId} filters={filters} open={panelOpen} onChange={setFilters} />
        </>
      }
      side={
        <PeriodPane
          filters={filters}
          view={view}
          onView={setView}
          days={ready ? found : null}
          customers={customers}
          quiet={filters.q !== '' || (ready && found.length === 0)}
          onDay={(day) => setFilters({ day })}
          onMonth={(month) => goTo({ year: filters.year, month })}
          detail={rowOpen && <RecordDetail target={pickedRow} focus={picked?.byKey ?? false} onDirty={setUnsaved} onClose={closeRow} onChanged={reload} />}
        />
      }
      list={
        <section id={tabPanelId('history', filters.tab)} role="tabpanel" aria-labelledby={tabId('history', filters.tab)} className="md:absolute md:inset-0 md:flex md:flex-col">
          {list}
        </section>
      }
      after={
        <>
          <EditRecordDialog target={edit.target} onClose={edit.close} onChanged={reload} />
          <DiscardQuestion
            open={leaving !== null}
            onKeep={() => setLeaving(null)}
            onDiscard={() => {
              unsaved.current = false
              setLeaving(null)
              // Once the question is gone: the page behind it cannot take the focus before
              requestAnimationFrame(() => leaving?.go())
            }}
          />
          <ExportDialog
            open={exportOpen}
            onClose={() => toggleExport(false)}
            defaultMonth={exportDefault}
            years={years}
            loaded={fullYear?.records.ok && fullYear.expenses.ok ? { year: fullYear.year, records: fullYear.records.data, expenses: fullYear.expenses.data } : null}
          />
        </>
      }
    />
  )
}
