import { DEFAULT_CUSTOMER_NAME, type Record as AppRecord } from '@/types'
import { addDays, formatBangkok, shortWeekday, startOfBangkokDay, startOfWeek } from '@/lib/time/bangkok'

/** dashboard_today(): today's totals (M006) */
export interface TodayTotals {
  totalIncome: number
  paidIncome: number
  unpaidIncome: number
  expense: number
  washCount: number
  polishCount: number
  yesterdayIncome: number
}

/** One row of daily_series(): a Bangkok day and its totals */
export interface DayTotal {
  day: string
  income: number
  expense: number
}

export interface CustomerTimePeriod {
  washCount: number
  washAmount: number
  polishCount: number
  polishAmount: number
  total: number
}

/** One row of customer_breakdown(); `key` is the trimmed stored name, '' for the general customer */
export interface CustomerTotals {
  key: string
  week: CustomerTimePeriod
  month: CustomerTimePeriod
  year: CustomerTimePeriod
}

export interface CustomerBreakdownItem {
  customerName: string
  week: CustomerTimePeriod
  month: CustomerTimePeriod
  year: CustomerTimePeriod
}

export interface DashboardStats {
  todayTotalIncome: number
  todayPaid: number
  todayUnpaid: number
  todayExpense: number
  netProfit: number
  washCount: number
  polishCount: number
  diffAmount: number
  diffPct: number
  isUp: boolean
}

export type ChartMode = 'week' | 'month'

export const EMPTY_TODAY: TodayTotals = {
  totalIncome: 0, paidIncome: 0, unpaidIncome: 0, expense: 0, washCount: 0, polishCount: 0, yesterdayIncome: 0,
}

/** Hero card and stat row figures (net = cash received today − today's expenses, D-02) */
export function toStats(t: TodayTotals): DashboardStats {
  const diffAmount = t.totalIncome - t.yesterdayIncome
  return {
    todayTotalIncome: t.totalIncome,
    todayPaid: t.paidIncome,
    todayUnpaid: t.unpaidIncome,
    todayExpense: t.expense,
    netProfit: t.paidIncome - t.expense,
    washCount: t.washCount,
    polishCount: t.polishCount,
    diffAmount,
    diffPct: t.yesterdayIncome > 0 ? Math.round((diffAmount / t.yesterdayIncome) * 100) : 0,
    isUp: diffAmount >= 0,
  }
}

export interface ChartDay {
  day: string
  /** Under the bar: "พฤ. 24" for 7 days; for 30 days the day number under every fifth one, counted from today */
  label: string
  /** The day by name, for the table and the line that reads one bar: "พฤ. 24 ธ.ค." */
  date: string
  income: number
  expense: number
}

/** "พฤ. 24 ธ.ค.", or with the year "พฤ. 24 ธ.ค. 2569" */
export function dayName(day: string, year = false): string {
  return `${shortWeekday(day)} ${formatBangkok(startOfBangkokDay(day), { day: 'numeric', month: 'short', year: year ? 'numeric' : undefined })}`
}

/**
 * Chart bars for the last 7 or 30 days ending `today`. Days missing from `series`
 * show as 0, so the chart always has one bar per day. Which months the days belong to is said
 * once, above the chart (daysLabel): 30 days span two of them (QA DEF-12).
 */
export function toChartData(series: DayTotal[], mode: ChartMode, today: string): ChartDay[] {
  const days = mode === 'week' ? 7 : 30
  const byDay = new Map(series.map(d => [d.day, d]))
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - (days - 1))
    const date = formatBangkok(startOfBangkokDay(day), { day: 'numeric' })
    const totals = byDay.get(day)
    return {
      day,
      label: mode === 'week' ? `${shortWeekday(day)} ${date}` : (days - 1 - i) % 5 === 0 ? date : '',
      date: dayName(day),
      income: totals?.income ?? 0,
      expense: totals?.expense ?? 0,
    }
  })
}

const GRID_STEPS = [1, 10, 100, 1000, 10_000, 100_000].flatMap((n) => [n * 100, n * 200, n * 250, n * 500])

/** Round amounts for the lines behind the chart, three at most: 1,000 · 2,000 · 3,000 */
export function gridLines(max: number): number[] {
  const step = GRID_STEPS.find((s) => max / s <= 3) ?? max
  return Array.from({ length: Math.floor(max / step) }, (_, i) => step * (i + 1))
}

/** From one day to another, in words: "18-24 ธ.ค. 2569", "30 พ.ย. - 29 ธ.ค. 2569" */
export function daysLabel(from: string, to: string): string {
  const say = (day: string, options: Intl.DateTimeFormatOptions) => formatBangkok(startOfBangkokDay(day), options)
  const end = say(to, { day: 'numeric', month: 'short', year: 'numeric' })
  if (from === to) return end
  if (from.slice(0, 7) === to.slice(0, 7)) return `${say(from, { day: 'numeric' })}-${end}`
  const sameYear = from.slice(0, 4) === to.slice(0, 4)
  return `${say(from, { day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric' })} - ${end}`
}

const EMPTY_PERIOD: CustomerTimePeriod = { washCount: 0, washAmount: 0, polishCount: 0, polishAmount: 0, total: 0 }

const addPeriod = (a: CustomerTimePeriod, b: CustomerTimePeriod): CustomerTimePeriod => ({
  washCount: a.washCount + b.washCount,
  washAmount: a.washAmount + b.washAmount,
  polishCount: a.polishCount + b.polishCount,
  polishAmount: a.polishAmount + b.polishAmount,
  total: a.total + b.total,
})

/**
 * Customer cards: the unnamed customer is shown as "ลูกค้าทั่วไป" (merged with a
 * customer literally named that, as before), sorted by this month's total.
 */
export function toCustomerBreakdown(rows: CustomerTotals[]): CustomerBreakdownItem[] {
  const byName = new Map<string, CustomerBreakdownItem>()
  for (const row of rows) {
    const customerName = row.key || DEFAULT_CUSTOMER_NAME
    const seen = byName.get(customerName)
    byName.set(customerName, seen
      ? { customerName, week: addPeriod(seen.week, row.week), month: addPeriod(seen.month, row.month), year: addPeriod(seen.year, row.year) }
      : { customerName, week: row.week, month: row.month, year: row.year })
  }
  return [...byName.values()].sort((a, b) => b.month.total - a.month.total || b.year.total - a.year.total)
}

// ── Redesign (C4) ────────────────────────────────────────────────────────────

export interface DebtSummary {
  total: number
  /** Customers with something unpaid; all unnamed jobs count as one ("ลูกค้าทั่วไป") */
  customers: number
  cars: number
}

export function toDebtSummary(unpaid: readonly AppRecord[]): DebtSummary {
  const names = new Set(unpaid.map((r) => (r.customer_name ?? '').trim()))
  return { total: unpaid.reduce((sum, r) => sum + r.price, 0), customers: names.size, cars: unpaid.length }
}

/** Today's list: newest first (S03-03) */
export function newestFirst(records: readonly AppRecord[]): AppRecord[] {
  return [...records].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
}

/** Sentence under the chart, so the numbers do not depend on reading the bars */
export function chartSummary(data: ReadonlyArray<{ income: number; expense: number }>): { income: number; expense: number } {
  return data.reduce((acc, d) => ({ income: acc.income + d.income, expense: acc.expense + d.expense }), { income: 0, expense: 0 })
}

/**
 * "+13% จากเมื่อวาน"; nothing to say when it is the same, there was no income yesterday, or
 * today has none yet (it would read "−100%" every morning)
 */
export function changeText(stats: DashboardStats): string | null {
  if (stats.todayTotalIncome === 0 || stats.diffPct === 0) return null
  return `${stats.diffPct > 0 ? '+' : '−'}${Math.abs(stats.diffPct)}% จากเมื่อวาน`
}

/** "8 คัน ล้าง 6 ขัด 2" */
export function jobsText(stats: Pick<DashboardStats, 'washCount' | 'polishCount'>): string {
  const cars = stats.washCount + stats.polishCount
  return cars ? `${cars} คัน ล้าง ${stats.washCount} ขัด ${stats.polishCount}` : 'ยังไม่มีรถเข้าวันนี้'
}

export type CustomerPeriodKey = 'week' | 'month' | 'year'

/** The days a period covers so far: "21-24 ธ.ค. 2569", "ธันวาคม 2569", "ปี 2569" */
export function periodLabel(period: CustomerPeriodKey, today: string): string {
  if (period === 'week') return daysLabel(startOfWeek(today), today)
  if (period === 'month') return formatBangkok(startOfBangkokDay(today), { month: 'long', year: 'numeric' })
  return `ปี ${Number(today.slice(0, 4)) + 543}`
}

export interface CustomerShare {
  name: string
  total: number
  /** Whole percent of the period's total; the rows add up to exactly 100 */
  percent: number
  /** Not one customer: the rest summed, or everyone without a name */
  group: boolean
  washCount: number
  washAmount: number
  polishCount: number
  polishAmount: number
}

/** Name of the row that sums the customers below the top ones: "อื่น ๆ (12 ราย)" */
export const otherCustomersName = (count: number) => `อื่น ๆ (${count} ราย)`

/** Whole percents that add up to exactly 100: rounded down, then the largest remainders get one more */
export function wholeShares(totals: readonly number[]): number[] {
  const sum = totals.reduce((a, b) => a + b, 0)
  if (sum <= 0) return totals.map(() => 0)
  const exact = totals.map((t) => (t / sum) * 100)
  const shares = exact.map(Math.floor)
  const left = 100 - shares.reduce((a, b) => a + b, 0)
  const largestFirst = exact.map((x, i) => ({ i, rest: x - shares[i] })).sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (const { i } of largestFirst.slice(0, left)) shares[i]++
  return shares
}

/**
 * Top customers for a period plus the general customer (D-04). Customers with nothing
 * in the period are left out. The rest are summed in one "อื่น ๆ" row, so the rows add
 * up to the period's income and the shares to 100% (QA DEF-13).
 */
export function topCustomers(items: readonly CustomerBreakdownItem[], period: CustomerPeriodKey, top = 4): CustomerShare[] {
  const withSales = items.filter((i) => i[period].total > 0)
  const sorted = [...withSales].sort((a, b) => b[period].total - a[period].total)
  const allNamed = sorted.filter((i) => i.customerName !== DEFAULT_CUSTOMER_NAME)
  const named = allNamed.slice(0, top)
  const rest = allNamed.slice(top)
  const general = sorted.find((i) => i.customerName === DEFAULT_CUSTOMER_NAME)
  const others: CustomerBreakdownItem[] = rest.length
    ? [{ customerName: otherCustomersName(rest.length), week: EMPTY_PERIOD, month: EMPTY_PERIOD, year: EMPTY_PERIOD, [period]: rest.map((i) => i[period]).reduce(addPeriod, EMPTY_PERIOD) }]
    : []
  const rows = [...named, ...others, ...(general ? [general] : [])]
  const shares = wholeShares(rows.map((i) => i[period].total))
  return rows.map((i, at) => ({ name: i.customerName, percent: shares[at], group: at >= named.length, ...i[period] }))
}

// ── Income of the week and the month — only data the dashboard already loads ──

/** Income of this week (from Monday) and this month, summed over every customer of customer_breakdown() */
export function periodTotals(rows: readonly CustomerTotals[]): { week: CustomerTimePeriod; month: CustomerTimePeriod } {
  return rows.reduce(
    (acc, r) => ({ week: addPeriod(acc.week, r.week), month: addPeriod(acc.month, r.month) }),
    { week: EMPTY_PERIOD, month: EMPTY_PERIOD },
  )
}

/** Named customers with income this month (walk-ins without a name are not counted) */
export function customersThisMonth(rows: readonly CustomerTotals[]): number {
  return new Set(rows.filter((r) => r.key.trim() !== '' && r.key !== DEFAULT_CUSTOMER_NAME && r.month.total > 0).map((r) => r.key.trim())).size
}

