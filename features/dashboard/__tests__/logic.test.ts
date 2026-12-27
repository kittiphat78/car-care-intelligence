import { describe, it, expect } from 'vitest'
import { customersThisMonth, periodTotals, toChartData, toCustomerBreakdown, todayShares, toStats, type CustomerTimePeriod } from '@/features/dashboard/logic'

const p = (washCount: number, washAmount: number, polishCount = 0, polishAmount = 0): CustomerTimePeriod =>
  ({ washCount, washAmount, polishCount, polishAmount, total: washAmount + polishAmount })

describe('toStats', () => {
  it('derives net cash and the change against yesterday (same formulas as before)', () => {
    const stats = toStats({ totalIncome: 2050, paidIncome: 550, unpaidIncome: 1500, expense: 75, washCount: 3, polishCount: 1, yesterdayIncome: 2100 })
    expect(stats).toEqual({
      todayTotalIncome: 2050, todayPaid: 550, todayUnpaid: 1500, todayExpense: 75,
      netProfit: 475, washCount: 3, polishCount: 1, diffAmount: -50, diffPct: -2, isUp: false,
    })
  })

  it('shows 0% when there was no income yesterday', () => {
    expect(toStats({ totalIncome: 600, paidIncome: 0, unpaidIncome: 600, expense: 350, washCount: 3, polishCount: 0, yesterdayIncome: 0 }))
      .toMatchObject({ netProfit: -350, diffPct: 0, isUp: true })
  })
})

describe('toChartData', () => {
  const series = [
    { day: '2026-10-08', income: 0, expense: 11 },
    { day: '2026-10-13', income: 2100, expense: 40 },
    { day: '2026-10-14', income: 2000, expense: 70 },
  ]

  it('has one bar per day ending today, oldest first, with missing days as 0', () => {
    const week = toChartData(series, 'week', '2026-10-14')
    expect(week).toHaveLength(7)
    expect(week.map(d => [d.income, d.expense])).toEqual([[0, 11], [0, 0], [0, 0], [0, 0], [0, 0], [2100, 40], [2000, 70]])
    expect(toChartData(series, 'month', '2026-10-14')).toHaveLength(30)
  })

  it('labels week bars with Thai weekdays and month bars with the day number', () => {
    expect(toChartData([], 'week', '2026-10-14').at(-1)?.label).toBe(new Date('2026-10-14T00:00:00+07:00').toLocaleDateString('th-TH', { weekday: 'short', timeZone: 'Asia/Bangkok' }))
    expect(toChartData([], 'month', '2026-10-14').at(-1)?.label).toBe('14')
  })

  it('names the month on the first day and on each 1st of 30 days, and the full date of every day (QA DEF-12)', () => {
    const month = toChartData([], 'month', '2026-10-14')
    const day = (d: string, options: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00+07:00`).toLocaleDateString('th-TH', { ...options, timeZone: 'Asia/Bangkok' })
    expect(month[0].label).toBe(day('2026-09-15', { day: 'numeric', month: 'short' }))
    expect(month.find((d) => d.label.startsWith('1 '))?.label).toBe(day('2026-10-01', { day: 'numeric', month: 'short' }))
    expect(month[1].label).toBe('16')
    expect(month.at(-1)?.date).toBe(day('2026-10-14', { weekday: 'short', day: 'numeric', month: 'short' }))
  })
})

describe('toCustomerBreakdown', () => {
  it('names the unnamed customer, merges it with a customer literally called that, and sorts by this month', () => {
    const items = toCustomerBreakdown([
      { key: 'ก', week: p(2, 450, 1, 1500), month: p(3, 570, 1, 1500), year: p(3, 570, 1, 1500) },
      { key: '', week: p(3, 350), month: p(3, 350), year: p(3, 350) },
      { key: 'ลูกค้าทั่วไป', week: p(0, 0), month: p(1, 100), year: p(1, 100) },
      { key: 'ข', week: p(0, 0, 1, 2000), month: p(0, 0, 1, 2000), year: p(0, 0, 2, 3000) },
    ])
    expect(items.map(i => i.customerName)).toEqual(['ก', 'ข', 'ลูกค้าทั่วไป'])
    expect(items[2].month).toEqual(p(4, 450))
  })
})

describe('glass home figures (ADR-28)', () => {
  const p = (total: number, washCount = 0, polishCount = 0): CustomerTimePeriod => ({ washCount, washAmount: 0, polishCount, polishAmount: 0, total })
  const rows = [
    { key: '', week: p(300, 2), month: p(900, 6), year: p(900, 6) },
    { key: 'เต็นท์ ก', week: p(1800, 0, 1), month: p(5400, 1, 3), year: p(5400, 1, 3) },
    { key: 'คุณ ข', week: p(0), month: p(0), year: p(700, 3) },
  ]

  it('adds up this week and this month over every customer, the unnamed one included', () => {
    expect(periodTotals(rows)).toEqual({ week: p(2100, 2, 1), month: p(6300, 7, 3) })
    expect(periodTotals([])).toEqual({ week: p(0), month: p(0) })
  })

  it('counts named customers with income this month only', () => {
    expect(customersThisMonth(rows)).toBe(1)
  })

  it('gives the share received and the share of washes, with no division by zero', () => {
    expect(todayShares(toStats({ totalIncome: 1000, paidIncome: 780, unpaidIncome: 220, expense: 0, washCount: 18, polishCount: 2, yesterdayIncome: 0 }))).toEqual({ paidPct: 78, washPct: 90 })
    expect(todayShares(toStats({ totalIncome: 0, paidIncome: 0, unpaidIncome: 0, expense: 0, washCount: 0, polishCount: 0, yesterdayIncome: 0 }))).toEqual({ paidPct: 0, washPct: 0 })
  })
})

