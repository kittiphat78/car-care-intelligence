'use client'

import { memo, useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { keptPeriod, loadHistoryPeriod, type PeriodData } from '../shared'
import { historyKey, seed, type ServerData } from '@/lib/data-store'
import { useOutbox, useReloadWhenSent, withOutboxExpenses, withOutboxIncome, type OutboxSnapshot } from '@/features/records/outbox'
import { pushUrl, replaceUrl } from '@/lib/url-state'
import { cn } from '@/lib/cn'
import { useKeepEarlyTyping } from '@/lib/use-early-typing'
import { bangkokParts, formatBangkok } from '@/lib/time/bangkok'
import { toUserMessage } from '@/lib/errors'
import { reportAppError } from '@/lib/observability'
import type { Result } from '@/lib/result'
import { Badge } from '@/components/ui/Badge'
import { Banner } from '@/components/ui/Banner'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/components/ui/Skeleton'
import { Tabs, tabId, tabPanelId } from '@/components/ui/Tabs'
import { TextInput } from '@/components/ui/TextInput'
import { EmptyState } from '@/components/patterns/EmptyState'
import { FormField, describedBy } from '@/components/patterns/FormField'
import { MonthYearPicker, SearchField, thaiDate } from '@/components/patterns/fields'
import { EditRecordDialog } from '@/features/records/components/EditRecordDialog'
import { ExpenseRow, IncomeRow } from '@/features/records/components/RecordRow'
import { useEditParam } from '@/features/records/useEditParam'
import { DEFAULT_CUSTOMER_NAME, type Expense, type Record as AppRecord } from '@/types'
import { useMediaQuery, TABLE_SCREEN } from '@/lib/use-media-query'
import {
  activeFilterCount,
  dateRangeError,
  expenseSummary,
  filterExpenses,
  filterIncome,
  filtersQuery,
  groupByDay,
  incomeSummary,
  filterParams,
  firstRows,
  groupsTotal,
  parseFilters,
  periodDays,
  periodLabel,
  ROWS_STEP,
  type DayGroup,
  type HistoryFilters,
} from '../logic'
import { ExportDialog } from './ExportDialog'

// screen-specifications.md §5 — /history. Everything that changes the view is in the URL,
// changed in the browser only (lib/url-state.ts) so a filter or tab shows at once.

const baht = (n: number) => `฿${n.toLocaleString('en-US')}`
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
  const thisYear = bangkokParts().year
  const years = useMemo(() => Array.from({ length: thisYear - EARLIEST_YEAR + 1 }, (_, i) => thisYear - i), [thisYear])

  // ── URL ──
  const setFilters = useCallback(
    (patch: Partial<HistoryFilters>) => {
      const next = { ...filters, ...patch }
      const params = new URLSearchParams(filtersQuery(next))
      // Keep dialogs that are open (edit/export), read from the address as it is now: the
      // search is written after a typing pause, and a dialog opened in that pause is not in
      // the params of the last render (it closed again on slow phones, lib/url-state.ts)
      const live = new URLSearchParams(window.location.search)
      for (const key of ['edit', 'export']) {
        const value = live.get(key)
        if (value !== null) params.set(key, value)
      }
      const query = params.toString()
      replaceUrl(query ? `${pathname}?${query}` : pathname)
    },
    [filters, pathname],
  )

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
    const fromServer = initial && initial.value.year === filters.year && initial.value.month === filters.month ? initial.value : null
    if (fromServer && fromServer.records.ok && fromServer.expenses.ok) seed(historyKey(fromServer.year, fromServer.month), fromServer, initial!.takenAt)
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

  const filterCount = activeFilterCount(filters)
  const clearFilters = () => {
    setQuery('')
    lastPushed.current = ''
    setFilters({ q: '', from: '', to: '', job: 'all' })
  }

  // ── The list ──
  // A month of rows (a year with "ทั้งปี") is the slow part of a tap: the tab, the filters
  // and the summary change first and the rows follow (useDeferredValue), dimmed until
  // they do (and cannot be tapped: the rows may still be those of the other tab). The first
  // render shows the skeleton, so a year kept from the last visit does not hold up the page.
  const listFilters = useDeferredValue(filters)
  const listData = useDeferredValue(current, null)
  const listStale = !loading && (listFilters !== filters || listData !== current)
  const listRecords = useMemo(() => (listData?.records.ok ? listData.records.data : []), [listData])
  const incomeGroups = useMemo(() => groupByDay(filterIncome(listRecords, listFilters)), [listRecords, listFilters])
  const expenseGroups = useMemo(
    () => groupByDay(filterExpenses(listData?.expenses.ok ? listData.expenses.data : [], listFilters)),
    [listData, listFilters],
  )
  const listFiltered = activeFilterCount(listFilters) > 0
  const found = useMemo(() => groupsTotal<AppRecord | Expense>(listFilters.tab === 'income' ? incomeGroups : expenseGroups), [listFilters.tab, incomeGroups, expenseGroups])
  // The list starts again from the top for other filters (a new key), not when a row is saved
  const listKey = JSON.stringify(listFilters)
  // Handlers that keep their identity, so the memoised list skips the urgent render
  const latest = useRef({ clear: clearFilters, open: edit.open })
  useEffect(() => {
    latest.current = { clear: clearFilters, open: edit.open }
  })
  const clearFromList = useCallback(() => latest.current.clear(), [])
  const openIncome = useCallback((id: string) => latest.current.open('income', id), [])
  const openExpense = useCallback((id: string) => latest.current.open('expense', id), [])
  const now = bangkokParts()
  const exportDefault = { year: filters.year, month: filters.month === 0 ? (filters.year === now.year ? now.month : 12) : filters.month }

  // grid-cols-1 = minmax(0, 1fr): nothing inside (e.g. an Android <select>, which is as
  // wide as its longest option) can make the column wider than the screen
  return (
    <div ref={rootRef} className="grid grid-cols-1 gap-4 pb-4">
      {/* Export sits by the title (it was under the summary, pushing the list down on phones,
          Phase A M4); on wider screens it follows the period picker */}
      <header className="flex flex-wrap items-end gap-3 pt-6">
        <h1 className="mr-auto text-title text-text">ประวัติ</h1>
        <Button variant="secondary" leadingIcon="download" onClick={() => toggleExport(true)} className="sm:order-last">
          ส่งออก Excel
        </Button>
        <div className="w-full sm:w-auto sm:min-w-72">
          <MonthYearPicker
            id="history-period"
            label="ช่วงเวลา"
            month={filters.month}
            year={filters.year}
            years={years}
            allowWholeYear
            onChange={({ month, year }) => setFilters({ month, year })}
          />
        </div>
      </header>

      <Tabs
        idBase="history"
        label="ประเภทรายการ"
        value={filters.tab}
        onChange={(tab) => setFilters({ tab, job: 'all' })}
        tabs={[
          { value: 'income', label: 'รายรับ' },
          { value: 'expense', label: 'รายจ่าย' },
        ]}
      />

      <section id={tabPanelId('history', filters.tab)} role="tabpanel" aria-labelledby={tabId('history', filters.tab)} className="grid grid-cols-1 gap-4">
        <PeriodSummary filters={filters} records={current?.records} expenses={current?.expenses} />

        <FilterPanel filters={filters} query={query} onQuery={setQuery} onChange={setFilters} count={filterCount} onClear={clearFilters} />

        {failed && (
          <Banner tone="danger" title="โหลดประวัติไม่สำเร็จ" action={<Button variant="ghost" onClick={reload}>ลองอีกครั้ง</Button>}>
            {toUserMessage(failed.error)}
          </Banner>
        )}

        {/* How much the search and filters found: the summary above stays the whole period's (QA DEF-08) */}
        {!loading && !failed && listFiltered && found.count > 0 && (
          <p role="status" className="text-body text-text-secondary tabular-nums">
            พบ {found.count} รายการ · รวม <span className={cn('font-bold', listFilters.tab === 'income' ? 'text-income' : 'text-expense')}>{baht(found.total)}</span>
          </p>
        )}

        {loading || listData === null ? (
          <Card>
            <SkeletonGroup>
              {Array.from({ length: 6 }, (_, i) => (
                <SkeletonRow key={i} />
              ))}
            </SkeletonGroup>
          </Card>
        ) : failed ? null : (
          // inert while it catches up: a tap on a row of the other tab must not open it
          <div aria-busy={listStale || undefined} inert={listStale || undefined} className={cn('transition-opacity duration-150', listStale && 'opacity-60')}>
            {listFilters.tab === 'income' ? (
              <RecordList
                key={listKey}
                groups={incomeGroups}
                kind="income"
                empty={listRecords.length === 0 || incomeGroups.length === 0}
                filtered={listFiltered}
                filters={listFilters}
                onClear={clearFromList}
                onOpen={openIncome}
              />
            ) : (
              <RecordList
                key={listKey}
                groups={expenseGroups}
                kind="expense"
                empty={expenseGroups.length === 0}
                filtered={listFiltered}
                filters={listFilters}
                onClear={clearFromList}
                onOpen={openExpense}
              />
            )}
          </div>
        )}
      </section>

      <EditRecordDialog target={edit.target} onClose={edit.close} onChanged={reload} />
      <ExportDialog
        open={exportOpen}
        onClose={() => toggleExport(false)}
        defaultMonth={exportDefault}
        years={years}
        loaded={fullYear?.records.ok && fullYear.expenses.ok ? { year: fullYear.year, records: fullYear.records.data, expenses: fullYear.expenses.data } : null}
      />
    </div>
  )
}

// ── PeriodSummary (component-specifications.md §3.6) ────────────────────────

function PeriodSummary({
  filters,
  records,
  expenses,
}: {
  filters: HistoryFilters
  records?: Result<AppRecord[]>
  expenses?: Result<Expense[]>
}) {
  const id = useId()
  const side = filters.tab === 'income' ? records : expenses
  return (
    <Card as="section" aria-labelledby={id}>
      <div className="grid grid-cols-1 gap-3">
        <h2 id={id} className="text-label text-text-secondary">
          {filters.tab === 'income' ? 'รายรับรวม' : 'รายจ่ายรวม'} {periodLabel(filters)}
        </h2>
        {!side ? (
          // Line for line the size of what comes, so the list below does not jump (CLS, P2)
          <SkeletonGroup className="grid grid-cols-1 gap-3">
            <div className="text-title-lg">
              <Skeleton className="h-[1lh] w-48" />
            </div>
            {filters.tab === 'income' ? (
              <div className={STATS}>
                <StatSkeleton />
                <StatSkeleton />
              </div>
            ) : (
              <div className="text-caption">
                <Skeleton className="h-[1lh] w-20" />
              </div>
            )}
          </SkeletonGroup>
        ) : !side.ok ? (
          <p className="text-body text-text-secondary">—</p>
        ) : filters.tab === 'income' && records?.ok ? (
          (() => {
            const s = incomeSummary(records.data, filters.month)
            return (
              <>
                {/* The period's income as a gradient figure, like cash today on the home page (ADR-28) */}
                <p className="w-fit text-title-lg text-gradient tabular-nums">{baht(s.total)}</p>
                <dl className={STATS}>
                  <Stat label="ล้างรถ" value={`${s.washCount} คัน`} sub={baht(s.washTotal)} tone="text-wash" />
                  <Stat label="ขัดสี" value={`${s.polishCount} คัน`} sub={baht(s.polishTotal)} tone="text-polish" />
                  {s.unpaidTotal > 0 && <Stat label="ยังค้างชำระ" value={baht(s.unpaidTotal)} tone="text-unpaid" />}
                </dl>
              </>
            )
          })()
        ) : expenses?.ok ? (
          (() => {
            const s = expenseSummary(expenses.data, filters.month)
            return (
              <>
                <p className="text-title-lg text-expense tabular-nums">{baht(s.total)}</p>
                <p className="text-caption text-text-secondary">{s.count} รายการ</p>
              </>
            )
          })()
        ) : null}
      </div>
    </Card>
  )
}

// Wash, polish and unpaid on one row (unpaid sat alone on a second row on phones, Phase A
// L5); each box needs ~6rem, so they wrap only on very narrow screens or with large text
const STATS = 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-2'

function StatSkeleton() {
  return (
    <div className="grid rounded-md border glass px-3 py-2">
      <div className="text-caption">
        <Skeleton className="h-[1lh] w-10" />
      </div>
      <div className="text-body">
        <Skeleton className="h-[1lh] w-14" />
      </div>
      <div className="text-caption">
        <Skeleton className="h-[1lh] w-16" />
      </div>
    </div>
  )
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone: string }) {
  return (
    <div className="rounded-md border glass px-3 py-2">
      <dt className="text-caption text-text-secondary">{label}</dt>
      <dd className={cn('text-body font-bold tabular-nums', tone)}>{value}</dd>
      {sub && <dd className="text-caption text-text-secondary tabular-nums">{sub}</dd>}
    </div>
  )
}

// ── FilterPanel (§3.7) ───────────────────────────────────────────────────────

function FilterPanel({
  filters,
  query,
  onQuery,
  onChange,
  count,
  onClear,
}: {
  filters: HistoryFilters
  query: string
  onQuery: (q: string) => void
  onChange: (patch: Partial<HistoryFilters>) => void
  count: number
  onClear: () => void
}) {
  const [open, setOpen] = useState(!!(filters.from || filters.to || (filters.job !== 'all' && filters.tab === 'income')))
  const panelId = useId()
  // Only days of the period shown can be found; the end not before the start (QA DEF-10)
  const period = periodDays(filters)
  const rangeError = dateRangeError(filters.from, filters.to)
  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <SearchField
            id="history-search"
            label={filters.tab === 'income' ? 'ค้นหาทะเบียน ลูกค้า หรือหมายเหตุ' : 'ค้นหารายการจ่าย'}
            placeholder={filters.tab === 'income' ? 'ทะเบียน / ลูกค้า' : 'ค้นหารายการ'}
            value={query}
            onChange={onQuery}
          />
        </div>
        <Button variant="secondary" leadingIcon="calendar" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)} className="lg:hidden">
          ตัวกรอง{count > 0 ? ` (${count})` : ''}
        </Button>
      </div>
      <div id={panelId} className={cn('grid-cols-1 gap-3 lg:grid lg:grid-cols-[1fr_1fr_auto] lg:items-end', open ? 'grid' : 'hidden')}>
        <div className="grid grid-cols-2 gap-2 lg:col-span-2">
          {/* The box shows the date the browser's way (often mm/dd/yyyy in ค.ศ.); the hint
              says it in Thai (QA DEF-07) */}
          <FormField id="history-from" label="ตั้งแต่วันที่" hint={filters.from ? thaiDate(filters.from) : undefined}>
            <TextInput
              id="history-from"
              type="date"
              min={period.first}
              max={filters.to && !rangeError ? filters.to : period.last}
              value={filters.from}
              onChange={(e) => onChange({ from: e.target.value })}
              aria-describedby={describedBy('history-from', { hint: filters.from })}
            />
          </FormField>
          <FormField id="history-to" label="ถึงวันที่" hint={filters.to ? thaiDate(filters.to) : undefined} error={rangeError}>
            <TextInput
              id="history-to"
              type="date"
              min={filters.from && !rangeError ? filters.from : period.first}
              max={period.last}
              value={filters.to}
              onChange={(e) => onChange({ to: e.target.value })}
              invalid={!!rangeError}
              aria-describedby={describedBy('history-to', { hint: filters.to, error: rangeError })}
            />
          </FormField>
        </div>
        {filters.tab === 'income' && (
          <ChoiceGroup
            label="ประเภทงาน"
            value={filters.job}
            onChange={(v) => onChange({ job: v ?? 'all' })}
            options={[
              { value: 'all', label: 'ทั้งหมด' },
              { value: 'wash', label: 'ล้างรถ', tone: 'wash' },
              { value: 'polish', label: 'ขัดสี', tone: 'polish' },
            ]}
          />
        )}
        {count > 0 && (
          <Button variant="ghost" leadingIcon="x" onClick={onClear} className="justify-self-start">
            ล้างตัวกรอง
          </Button>
        )}
      </div>
    </div>
  )
}

// ── List: day groups (phones/tablets) or a table (wide screens) ─────────────

const RecordList = memo(function RecordList({
  groups,
  kind,
  empty,
  filtered,
  filters,
  onClear,
  onOpen,
}: {
  groups: DayGroup<AppRecord>[] | DayGroup<Expense>[]
  kind: 'income' | 'expense'
  empty: boolean
  filtered: boolean
  filters: HistoryFilters
  onClear: () => void
  onOpen: (id: string) => void
}) {
  const wide = useMediaQuery(TABLE_SCREEN)
  const [limit, setLimit] = useState(ROWS_STEP)
  if (empty || groups.length === 0) {
    return (
      <Card>
        {filtered ? (
          <EmptyState
            icon="search"
            title={filters.q ? `ไม่พบรายการที่ตรงกับ “${filters.q}”` : 'ไม่พบรายการที่ตรงกับตัวกรอง'}
            action={
              <Button variant="secondary" onClick={onClear}>
                ล้างตัวกรอง
              </Button>
            }
          />
        ) : (
          <EmptyState icon="history" title={`ไม่มี${kind === 'income' ? 'รายรับ' : 'รายจ่าย'}ใน${periodLabel(filters).startsWith('ปี') ? '' : 'เดือน '}${periodLabel(filters)}`} />
        )}
      </Card>
    )
  }

  // A step of whole days at a time (QA DEF-14)
  const { shown, hidden } = firstRows<AppRecord | Expense>(groups, limit)
  const more =
    hidden > 0 ? (
      <Button variant="secondary" fullWidth onClick={() => setLimit((n) => n + ROWS_STEP)}>
        แสดงเพิ่ม (เหลืออีก {hidden} รายการ)
      </Button>
    ) : null

  // One layout only: rendering both and hiding one doubled the work of every row
  // (optimization-log O-04)
  if (wide)
    return (
      <div className="grid grid-cols-1 gap-4">
        <DataTable groups={shown as typeof groups} kind={kind} onOpen={onOpen} />
        {more}
      </div>
    )

  return (
    <div className="grid grid-cols-1 gap-4">
      {(shown as typeof groups).map((g) => (
        <section key={g.day} aria-label={g.label}>
          <DayGroupHeader group={g} kind={kind} />
          <Card className="p-2!">
            <ul className="grid grid-cols-1 divide-y divide-border">
              {(g.items as Array<AppRecord | Expense>).map((row) => (
                <li key={row.id}>
                  {kind === 'income' ? (
                    <IncomeRow record={row as AppRecord} showAudit onOpen={(r) => onOpen(r.id)} />
                  ) : (
                    <ExpenseRow expense={row as Expense} showAudit onOpen={(e) => onOpen(e.id)} />
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ))}
      {more}
    </div>
  )
})

function DayGroupHeader({ group, kind }: { group: DayGroup<AppRecord> | DayGroup<Expense>; kind: 'income' | 'expense' }) {
  return (
    // The solid colour of floating glass, rounded with a light edge (ADR-28). Not blurred: a month
    // has ~14 of these, and blurring them all added ~20 ms of blocking time to the page (G-06)
    <h2 className="sticky top-0 z-10 -mx-2 mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-md border border-glass-border bg-glass-float-solid px-2 py-2">
      <span className="text-body font-semibold text-text">{group.label}</span>
      <span className="flex items-baseline gap-2">
        {kind === 'income' && (
          <span className="text-caption text-text-secondary">
            ล้างรถ {group.washCount} · ขัดสี {group.polishCount}
          </span>
        )}
        <span className={cn('text-body font-bold tabular-nums', kind === 'income' ? 'text-income' : 'text-expense')}>{baht(group.total)}</span>
      </span>
    </h2>
  )
}

const time = (at: string) => formatBangkok(at, { hour: '2-digit', minute: '2-digit', hour12: false })
const by = (email?: string) => email?.split('@')[0] ?? '—'

/** component-specifications.md §2.12 — wide screens only */
function DataTable({ groups, kind, onOpen }: { groups: DayGroup<AppRecord>[] | DayGroup<Expense>[]; kind: 'income' | 'expense'; onOpen: (id: string) => void }) {
  const th = 'sticky top-0 bg-surface-2 px-3 py-2 text-left text-caption font-medium text-text-secondary'
  const td = 'px-3 py-3 align-middle'
  // overflow-x-auto, not hidden: with large text the columns can be wider than the card.
  // It scrolls sideways instead of cutting off the edit buttons, and tabbing to one
  // scrolls it into view (accessibility-guidelines 1.4.10 allows this for DataTable)
  return (
    <Card className="overflow-x-auto p-0!">
      <table className="w-full text-body">
        <caption className="sr-only">{kind === 'income' ? 'รายการรายรับ' : 'รายการรายจ่าย'}</caption>
        <thead>
          {kind === 'income' ? (
            <tr>
              <th scope="col" className={th}>วันที่</th>
              <th scope="col" className={th}>เวลา</th>
              <th scope="col" className={th}>ทะเบียน</th>
              <th scope="col" className={th}>ประเภท</th>
              <th scope="col" className={th}>ลูกค้า</th>
              <th scope="col" className={th}>สถานะ</th>
              <th scope="col" className={cn(th, 'text-right')}>ราคา</th>
              <th scope="col" className={th}>ผู้บันทึก</th>
              <th scope="col" className={th}><span className="sr-only">แก้ไข</span></th>
            </tr>
          ) : (
            <tr>
              <th scope="col" className={th}>วันที่</th>
              <th scope="col" className={th}>เวลา</th>
              <th scope="col" className={th}>รายการ</th>
              <th scope="col" className={th}>หมายเหตุ</th>
              <th scope="col" className={cn(th, 'text-right')}>จำนวน</th>
              <th scope="col" className={th}>ผู้บันทึก</th>
              <th scope="col" className={th}><span className="sr-only">แก้ไข</span></th>
            </tr>
          )}
        </thead>
        <tbody>
          {groups.map((g) =>
            (g.items as Array<AppRecord | Expense>).map((row, i) => {
              const date = i === 0 ? g.label.split(' · ')[0] : ''
              if (kind === 'income') {
                const r = row as AppRecord
                return (
                  <tr key={r.id} className="h-13 border-t border-border hover:bg-surface-2">
                    <td className={cn(td, 'whitespace-nowrap text-text-secondary')}>{date}</td>
                    <td className={cn(td, 'text-text-secondary tabular-nums')}>{time(r.created_at)}</td>
                    <td className={cn(td, 'font-semibold text-text')}>{r.plate}</td>
                    <td className={td}>
                      <Badge tone={r.type === 'polish' ? 'polish' : 'wash'}>{r.type === 'polish' ? 'ขัดสี' : 'ล้างรถ'}</Badge>
                    </td>
                    {/* Named the way the rows on phones name it, not "—" (QA DEF-15) */}
                    <td className={cn(td, 'text-text-secondary')}>{r.customer_name || DEFAULT_CUSTOMER_NAME}</td>
                    <td className={td}>
                      {r.payment_status === 'unpaid' ? (
                        <Badge tone="warning" icon="clock">ค้างชำระ</Badge>
                      ) : (
                        <Badge tone="success">ชำระแล้ว</Badge>
                      )}
                    </td>
                    <td className={cn(td, 'text-right font-bold tabular-nums', r.payment_status === 'unpaid' ? 'text-unpaid' : 'text-text')}>{baht(r.price)}</td>
                    <td className={cn(td, 'text-caption text-text-tertiary')}>{by(r.created_by_email)}</td>
                    <td className={cn(td, 'text-right')}>
                      <Button variant="ghost" size="sm" leadingIcon="pencil" onClick={() => onOpen(r.id)} aria-label={`แก้ไข ${r.plate} ${baht(r.price)}`}>
                        แก้ไข
                      </Button>
                    </td>
                  </tr>
                )
              }
              const e = row as Expense
              return (
                <tr key={e.id} className="h-13 border-t border-border hover:bg-surface-2">
                  <td className={cn(td, 'whitespace-nowrap text-text-secondary')}>{date}</td>
                  <td className={cn(td, 'text-text-secondary tabular-nums')}>{time(e.created_at)}</td>
                  <td className={cn(td, 'font-semibold text-text')}>{e.title}</td>
                  <td className={cn(td, 'text-text-secondary')}>{e.note || '—'}</td>
                  <td className={cn(td, 'text-right font-bold text-expense tabular-nums')}>−{baht(e.amount)}</td>
                  <td className={cn(td, 'text-caption text-text-tertiary')}>{by(e.created_by_email)}</td>
                  <td className={cn(td, 'text-right')}>
                    <Button variant="ghost" size="sm" leadingIcon="pencil" onClick={() => onOpen(e.id)} aria-label={`แก้ไข ${e.title} ${baht(e.amount)}`}>
                      แก้ไข
                    </Button>
                  </td>
                </tr>
              )
            }),
          )}
        </tbody>
      </table>
    </Card>
  )
}
