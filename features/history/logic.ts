import { DEFAULT_CUSTOMER_NAME, type Expense, type Record as AppRecord } from '@/types'
import { addDays, bangkokMonthRange, bangkokParts, daysBetween, formatBangkok, startOfBangkokDay, startOfWeek, toBangkokDay } from '@/lib/time/bangkok'
import { dayName, topCustomers, type CustomerShare, type CustomerTimePeriod } from '@/features/dashboard/logic'
import type { ExportMode, MonthRef } from '@/lib/export/types'

export type { ExportMode, MonthRef } from '@/lib/export/types'

// Pure rules of /history (screen-specifications.md §5, user-flows UF-HIST-01, UF-EXP-01)

export type HistoryTab = 'income' | 'expense'
export type JobFilter = 'all' | 'wash' | 'polish'

export const MONTHS_TH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'] as const

/** Filters as kept in the URL: ?y ?m (0 = whole year) ?tab ?q ?from ?to ?job ?day */
export interface HistoryFilters {
  year: number
  month: number
  tab: HistoryTab
  q: string
  from: string
  to: string
  job: JobFilter
  /** One day of the month shown, chosen in the calendar; '' for all of them */
  day: string
}

/** Beside (or above) the list: the calendar of the month, or whose cars its income came from. ?view=cust */
export type PeriodView = 'cal' | 'cust'

const DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * The URL parameters that are filters, as one string. Other parameters (?edit, ?export)
 * change the URL too: parsing only these keeps the same filters object when a dialog
 * opens, so the list does not render all its rows again (opening the edit dialog on a
 * year of ~1,000 rows took ~850 ms on a slow phone, UX-04)
 */
export function filterParams(params: Pick<URLSearchParams, 'get'>): string {
  const kept = new URLSearchParams()
  for (const key of ['y', 'm', 'tab', 'q', 'from', 'to', 'job', 'day']) {
    const value = params.get(key)
    if (value !== null) kept.set(key, value)
  }
  return kept.toString()
}

export function parseFilters(params: URLSearchParams, now: Date = new Date()): HistoryFilters {
  const today = bangkokParts(now)
  const year = Number(params.get('y'))
  const month = params.has('m') ? Number(params.get('m')) : today.month
  const job = params.get('job')
  const period = {
    year: Number.isInteger(year) && year >= 2000 && year <= today.year ? year : today.year,
    month: Number.isInteger(month) && month >= 0 && month <= 12 ? month : today.month,
  }
  const day = params.get('day') ?? ''
  return {
    ...period,
    tab: params.get('tab') === 'expense' ? 'expense' : 'income',
    q: params.get('q') ?? '',
    from: DAY.test(params.get('from') ?? '') ? params.get('from')! : '',
    to: DAY.test(params.get('to') ?? '') ? params.get('to')! : '',
    job: job === 'wash' || job === 'polish' ? job : 'all',
    day: DAY.test(day) && period.month !== 0 && inside(day, period) ? day : '',
  }
}

const inside = (day: string, period: Pick<HistoryFilters, 'year' | 'month'>): boolean => {
  const { first, last } = periodDays(period)
  return day >= first && day <= last
}

/**
 * Another month (or a whole year) with the same search and job. Dates outside it are dropped:
 * they would hide every row of the new period.
 */
export function movedTo(f: HistoryFilters, period: Pick<HistoryFilters, 'year' | 'month'>): HistoryFilters {
  const keep = (day: string) => (day && inside(day, period) ? day : '')
  return { ...f, ...period, from: keep(f.from), to: keep(f.to), day: '' }
}

/** URL query for filters; defaults are left out so links stay short */
export function filtersQuery(f: HistoryFilters, now: Date = new Date()): string {
  const today = bangkokParts(now)
  const params = new URLSearchParams()
  if (f.year !== today.year) params.set('y', String(f.year))
  if (f.month !== today.month) params.set('m', String(f.month))
  if (f.tab !== 'income') params.set('tab', f.tab)
  if (f.q) params.set('q', f.q)
  if (f.from) params.set('from', f.from)
  if (f.to) params.set('to', f.to)
  if (f.tab === 'income' && f.job !== 'all') params.set('job', f.job)
  if (f.day) params.set('day', f.day)
  return params.toString()
}

/** Number of filters narrowing the list beyond the month */
export function activeFilterCount(f: HistoryFilters): number {
  return [f.q, f.from, f.to, f.tab === 'income' && f.job !== 'all'].filter(Boolean).length
}

/** The ones behind the ตัวกรอง button, for "ตัวกรอง (2)": the search stands beside it */
export const panelFilterCount = (f: HistoryFilters): number => activeFilterCount({ ...f, q: '' })

/**
 * The months to choose from, newest first, year by year. Months to come are left out, unless
 * something is already dated in them or one is being looked at.
 */
export function periodChoices(
  now: { year: number; month: number },
  earliestYear: number,
  chosen: Pick<HistoryFilters, 'year' | 'month'>,
  latestDated = 0,
): Array<{ year: number; months: number[] }> {
  const last = Math.max(now.month, latestDated, chosen.year === now.year ? chosen.month : 0)
  return Array.from({ length: now.year - Math.min(earliestYear, chosen.year) + 1 }, (_, i) => {
    const year = now.year - i
    return { year, months: Array.from({ length: i === 0 ? last : 12 }, (_, m) => (i === 0 ? last : 12) - m) }
  })
}

export const periodLabel = (f: Pick<HistoryFilters, 'year' | 'month'>) =>
  f.month === 0 ? `ปี ${f.year + 543}` : `${MONTHS_TH[f.month - 1]} ${f.year + 543}`

/** The period inside a sentence: "เดือนธันวาคม 2569", "ปี 2569" */
export const inPeriod = (f: Pick<HistoryFilters, 'year' | 'month'>) => (f.month === 0 ? '' : 'เดือน') + periodLabel(f)

type Row = AppRecord | Expense
const amountOf = (r: Row) => ('price' in r ? r.price : r.amount)

function inMonth<T extends Row>(rows: readonly T[], month: number): T[] {
  return month === 0 ? [...rows] : rows.filter((r) => bangkokParts(r.created_at).month === month)
}

/** Whole Bangkok days: from 00:00 of `from` to before 00:00 of the day after `to` (ER-10) */
function inRange(createdAt: string, from: string, to: string): boolean {
  const t = new Date(createdAt).getTime()
  if (from && t < startOfBangkokDay(from).getTime()) return false
  if (to && t >= startOfBangkokDay(addDays(to, 1)).getTime()) return false
  return true
}

const has = (text: string | null | undefined, q: string) => (text ?? '').toLowerCase().includes(q)

/** Plates without spaces, dots or dashes: "กล 6166" and "กล-6166" find "กล6166" and back (QA DEF-04) */
const plateText = (text: string | null | undefined) => (text ?? '').toLowerCase().replace(/[\s.-]/g, '')
const hasPlate = (plate: string | null | undefined, q: string) => {
  const key = plateText(q)
  return key !== '' && plateText(plate).includes(key)
}

export function filterIncome(records: readonly AppRecord[], f: HistoryFilters): AppRecord[] {
  const q = f.q.trim().toLowerCase()
  return inMonth(records, f.month).filter(
    (r) =>
      (!q || hasPlate(r.plate, q) || has(r.customer_name, q) || has(r.services?.[2], q)) &&
      (f.job === 'all' || r.type === f.job) &&
      inRange(r.created_at, f.from, f.to),
  )
}

export function filterExpenses(expenses: readonly Expense[], f: HistoryFilters): Expense[] {
  const q = f.q.trim().toLowerCase()
  return inMonth(expenses, f.month).filter((e) => (!q || has(e.title, q) || has(e.note, q)) && inRange(e.created_at, f.from, f.to))
}

export interface IncomeSummary {
  total: number
  washCount: number
  washTotal: number
  polishCount: number
  polishTotal: number
  unpaidTotal: number
}

/** PeriodSummary for the month (or year) shown, before search filters */
export function incomeSummary(records: readonly AppRecord[], month: number): IncomeSummary {
  const rows = inMonth(records, month)
  const sum = (list: readonly AppRecord[]) => list.reduce((s, r) => s + r.price, 0)
  const wash = rows.filter((r) => r.type === 'wash')
  const polish = rows.filter((r) => r.type === 'polish')
  return {
    total: sum(rows),
    washCount: wash.length,
    washTotal: sum(wash),
    polishCount: polish.length,
    polishTotal: sum(polish),
    unpaidTotal: sum(rows.filter((r) => r.payment_status === 'unpaid')),
  }
}

export function expenseSummary(expenses: readonly Expense[], month: number): { total: number; count: number } {
  const rows = inMonth(expenses, month)
  return { total: rows.reduce((s, e) => s + e.amount, 0), count: rows.length }
}

export interface DayGroup<T> {
  day: string
  /** "พ. 14 ต.ค." */
  label: string
  items: T[]
  total: number
  washCount: number
  polishCount: number
}

/** Rows by Bangkok day, newest day first, newest row first within a day */
export function groupByDay<T extends Row>(rows: readonly T[]): DayGroup<T>[] {
  const byDay = new Map<string, T[]>()
  for (const r of [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const day = toBangkokDay(r.created_at)
    byDay.set(day, [...(byDay.get(day) ?? []), r])
  }
  return [...byDay.entries()].map(([day, items]) => ({
    day,
    label: dayName(day),
    items,
    total: items.reduce((s, r) => s + amountOf(r), 0),
    washCount: items.filter((r) => 'type' in r && r.type === 'wash').length,
    polishCount: items.filter((r) => 'type' in r && r.type === 'polish').length,
  }))
}

/** "ล้าง 6 ขัด 2"; a job nobody did is left out */
export const jobsOf = (g: Pick<DayGroup<unknown>, 'washCount' | 'polishCount'>) =>
  [g.washCount > 0 && `ล้าง ${g.washCount}`, g.polishCount > 0 && `ขัด ${g.polishCount}`].filter(Boolean).join(' ')

// ── The period at a glance: a calendar of its days, its months, its customers ──

/** Amount per month of the year, January first */
export function amountsByMonth(days: ReadonlyArray<Pick<DayGroup<unknown>, 'day' | 'total'>>): number[] {
  const months = Array<number>(12).fill(0)
  for (const g of days) months[Number(g.day.slice(5, 7)) - 1] += g.total
  return months
}

/** How green a day is: thirds of the best day of the month. The amount is written in it too */
export const heatOf = (amount: number, best: number): 1 | 2 | 3 => Math.min(3, Math.max(1, Math.ceil((amount / best) * 3))) as 1 | 2 | 3

/**
 * The days a month's calendar shows, and the empty places before the first (weeks start on
 * Monday). This month ends with this week, unless something is dated later.
 */
export function calendarDays(year: number, month: number, today: string, dated: Iterable<string> = []): { blanks: number; days: string[] } {
  const { first, last } = periodDays({ year, month })
  let end = last
  if (today >= first && today <= last) {
    end = addDays(startOfWeek(today), 6)
    for (const day of dated) if (day > end) end = day
    if (end > last) end = last
  }
  return { blanks: daysBetween(startOfWeek(first), first), days: Array.from({ length: daysBetween(first, end) + 1 }, (_, i) => addDays(first, i)) }
}

const NOTHING: CustomerTimePeriod = { washCount: 0, washAmount: 0, polishCount: 0, polishAmount: 0, total: 0 }

/** Whose cars the income of the month (or year) came from, the way ภาพรวม shows it for this month */
export function customerShares(records: readonly AppRecord[], month: number): CustomerShare[] {
  const by = new Map<string, CustomerTimePeriod>()
  for (const r of inMonth(records, month)) {
    const name = r.customer_name?.trim() || DEFAULT_CUSTOMER_NAME
    const sum = by.get(name) ?? { ...NOTHING }
    if (r.type === 'polish') {
      sum.polishCount += 1
      sum.polishAmount += r.price
    } else {
      sum.washCount += 1
      sum.washAmount += r.price
    }
    sum.total += r.price
    by.set(name, sum)
  }
  return topCustomers([...by].map(([customerName, sums]) => ({ customerName, week: NOTHING, month: sums, year: NOTHING })), 'month')
}

/** Rows a list shows at first and adds each time "แสดงเพิ่ม" is pressed (QA DEF-14) */
export const ROWS_STEP = 100

/**
 * The first whole days of `groups` that hold at least `limit` rows, so a day is never cut
 * in two under its total. A year has ~1,000 rows: drawn at once, the page scrolled for
 * ever and was slow to open on phones (QA DEF-14). `hidden` counts the rows left out.
 */
export function firstRows<T>(groups: readonly DayGroup<T>[], limit: number): { shown: DayGroup<T>[]; hidden: number } {
  const shown: DayGroup<T>[] = []
  let rows = 0
  for (const g of groups) {
    if (rows >= limit) break
    shown.push(g)
    rows += g.items.length
  }
  const all = groups.reduce((n, g) => n + g.items.length, 0)
  return { shown, hidden: all - rows }
}

/** What the filters left: "พบ 3 รายการ รวม ฿650", next to the period's summary (QA DEF-08) */
export function groupsTotal<T>(groups: readonly DayGroup<T>[]): { count: number; total: number } {
  return groups.reduce((s, g) => ({ count: s.count + g.items.length, total: s.total + g.total }), { count: 0, total: 0 })
}

/** First and last day of the period shown, the only days a date filter can find (QA DEF-10) */
export function periodDays(f: Pick<HistoryFilters, 'year' | 'month'>): { first: string; last: string } {
  const pad = (n: number) => String(n).padStart(2, '0')
  if (f.month === 0) return { first: `${f.year}-01-01`, last: `${f.year}-12-31` }
  const first = `${f.year}-${pad(f.month)}-01`
  const next = f.month === 12 ? `${f.year + 1}-01-01` : `${f.year}-${pad(f.month + 1)}-01`
  return { first, last: addDays(next, -1) }
}

/** The date filters are the wrong way round (DEF-10): said instead of finding nothing */
export const dateRangeError = (from: string, to: string): string | null =>
  from && to && to < from ? 'วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มต้น' : null

// ── Export (UF-EXP-01) ───────────────────────────────────────────────────────

const index = (m: MonthRef) => m.year * 12 + m.month

/** "ธ.ค. 2569": two of them share a line on a phone */
export const shortMonth = (m: MonthRef): string => formatBangkok(bangkokMonthRange(m.year, m.month).start, { month: 'short', year: 'numeric' })

/** The months the export starts with: the one on screen, or the whole year on screen as far as it goes */
export function exportDefaults(period: MonthRef, choices: ReadonlyArray<{ year: number; months: readonly number[] }>): { from: MonthRef; to: MonthRef } {
  if (period.month !== 0) return { from: { year: period.year, month: period.month }, to: { year: period.year, month: period.month } }
  const last = Math.max(1, ...(choices.find((c) => c.year === period.year)?.months ?? [12]))
  return { from: { year: period.year, month: 1 }, to: { year: period.year, month: last } }
}

export function exportRangeError(from: MonthRef, to: MonthRef): string | null {
  return index(to) < index(from) ? 'เดือนสิ้นสุดต้องไม่ก่อนเดือนเริ่มต้น' : null
}

export function exportFileName(mode: ExportMode, from: MonthRef, to: MonthRef): string {
  const label = (m: MonthRef) => `${MONTHS_TH[m.month - 1]}${m.year + 543}`
  const range = index(from) === index(to) ? label(from) : `ตั้งแต่${label(from)}_ถึง${label(to)}`
  return mode === 'internal' ? `รายงานภายใน_${range}` : `สรุปรายรับและรายจ่าย_${range}`
}

/** Rows in the range, when the range is inside the year already loaded (for "พบ N รายการ") */
export function countInRange(records: readonly AppRecord[], expenses: readonly Expense[], loadedYear: number, from: MonthRef, to: MonthRef): number | null {
  if (from.year !== loadedYear || to.year !== loadedYear || exportRangeError(from, to)) return null
  const inside = (r: Row) => {
    const m = bangkokParts(r.created_at).month
    return m >= from.month && m <= to.month
  }
  return records.filter(inside).length + expenses.filter(inside).length
}
