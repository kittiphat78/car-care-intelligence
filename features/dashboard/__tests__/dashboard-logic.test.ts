import { describe, expect, it } from 'vitest'
import type { Record as AppRecord } from '@/types'
import { changeText, chartSummary, daysLabel, gridLines, jobsText, newestFirst, periodLabel, toDebtSummary, toStats, topCustomers, wholeShares, type CustomerBreakdownItem } from '../logic'

const rec = (over: Partial<AppRecord>): AppRecord =>
  ({ id: 'x', created_at: '2026-10-15T03:00:00Z', type: 'wash', plate: 'ก', services: [], price: 100, seq_number: 1, payment_status: 'unpaid', job_status: 'done', ...over }) as AppRecord

describe('toDebtSummary', () => {
  it('adds up unpaid jobs and counts all unnamed ones as one customer', () => {
    const debt = toDebtSummary([
      rec({ price: 150, customer_name: 'เต็นท์ A' }),
      rec({ price: 200, customer_name: ' เต็นท์ A ' }),
      rec({ price: 100, customer_name: '' }),
      rec({ price: 50 }),
    ])
    expect(debt).toEqual({ total: 500, customers: 2, cars: 4 })
  })
})

describe('newestFirst', () => {
  it('puts the latest record on top', () => {
    const list = newestFirst([rec({ id: 'a', created_at: '2026-10-15T01:00:00Z' }), rec({ id: 'b', created_at: '2026-10-15T05:00:00Z' })])
    expect(list.map((r) => r.id)).toEqual(['b', 'a'])
  })
})

describe('the chart', () => {
  it('is totalled in words', () => {
    expect(chartSummary([{ income: 100, expense: 30 }, { income: 50, expense: 0 }])).toEqual({ income: 150, expense: 30 })
  })

  it('has one to three lines at round amounts, whatever the income', () => {
    expect(gridLines(3200)).toEqual([2000])
    expect(gridLines(7400)).toEqual([2500, 5000])
    expect(gridLines(1500)).toEqual([500, 1000, 1500])
    expect(gridLines(48_000)).toEqual([20_000, 40_000])
    for (const max of [120, 999, 2450, 8000, 31_000, 260_000]) {
      const lines = gridLines(max)
      expect(lines.length).toBeGreaterThanOrEqual(1)
      expect(lines.length).toBeLessThanOrEqual(3)
      expect(lines.at(-1)).toBeLessThanOrEqual(max)
    }
    // Nothing earned yet: no line at all
    expect(gridLines(1)).toEqual([])
  })

  it('says which days it covers, with both months when there are two (QA DEF-12)', () => {
    expect(daysLabel('2026-12-18', '2026-12-24')).toBe('18-24 ธ.ค. 2569')
    expect(daysLabel('2026-11-30', '2026-12-29')).toBe('30 พ.ย. - 29 ธ.ค. 2569')
    expect(daysLabel('2026-12-26', '2027-01-01')).toBe('26 ธ.ค. 2569 - 1 ม.ค. 2570')
    expect(daysLabel('2026-12-24', '2026-12-24')).toBe('24 ธ.ค. 2569')
  })
})

describe('words of the day', () => {
  const stats = (over = {}) => toStats({ totalIncome: 500, paidIncome: 350, unpaidIncome: 150, expense: 100, washCount: 3, polishCount: 1, yesterdayIncome: 400, ...over })

  it('says how income compares with yesterday, and nothing when there is nothing to compare', () => {
    expect(changeText(stats())).toBe('+25% จากเมื่อวาน')
    expect(changeText(stats({ totalIncome: 300 }))).toBe('−25% จากเมื่อวาน')
    expect(changeText(stats({ totalIncome: 400 }))).toBeNull()
    expect(changeText(stats({ yesterdayIncome: 0 }))).toBeNull()
    // Not "−100%" every morning before the first car
    expect(changeText(stats({ totalIncome: 0 }))).toBeNull()
  })

  it('counts the cars', () => {
    expect(jobsText(stats())).toBe('4 คัน ล้าง 3 ขัด 1')
    expect(jobsText({ washCount: 0, polishCount: 0 })).toBe('ยังไม่มีรถเข้าวันนี้')
  })
})

describe('topCustomers (D-04)', () => {
  const period = (total: number) => ({ washCount: 1, washAmount: total, polishCount: 0, polishAmount: 0, total })
  const item = (name: string, month: number): CustomerBreakdownItem => ({ customerName: name, week: period(0), month: period(month), year: period(month) })

  it('shows the top named customers plus the general customer, with shares', () => {
    const rows = topCustomers(
      [item('A', 100), item('B', 400), item('ลูกค้าทั่วไป', 300), item('C', 200), item('D', 0)],
      'month',
      2,
    )
    // Total 1,000: the two biggest named customers, the rest summed, then the general customer last
    expect(rows.map((r) => [r.name, r.percent])).toEqual([
      ['B', 40],
      ['C', 20],
      ['อื่น ๆ (1 ราย)', 10],
      ['ลูกค้าทั่วไป', 30],
    ])
  })

  it('sums the customers below the top ones in one row, so the shares add up (QA DEF-13)', () => {
    const rows = topCustomers(
      [item('A', 100), item('B', 400), item('ลูกค้าทั่วไป', 300), item('C', 120), item('D', 80)],
      'month',
      2,
    )
    expect(rows.map((r) => [r.name, r.total, r.percent])).toEqual([
      ['B', 400, 40],
      ['C', 120, 12],
      ['อื่น ๆ (2 ราย)', 180, 18],
      ['ลูกค้าทั่วไป', 300, 30],
    ])
  })

  it('leaves out customers with nothing in the period', () => {
    expect(topCustomers([item('A', 100)], 'week')).toEqual([])
  })

  it('gives shares that add up to exactly 100, also when every one is a fraction', () => {
    expect(wholeShares([1, 1, 1])).toEqual([34, 33, 33])
    expect(wholeShares([570, 350, 100, 2000, 85])).toEqual([18, 11, 3, 65, 3])
    expect(wholeShares([570, 350, 100, 2000, 85]).reduce((a, b) => a + b, 0)).toBe(100)
    expect(wholeShares([])).toEqual([])
    expect(wholeShares([0, 0])).toEqual([0, 0])
  })

  it('marks the rows that are not one customer: the rest summed, and everyone without a name', () => {
    const rows = topCustomers([item('A', 100), item('B', 400), item('ลูกค้าทั่วไป', 300), item('C', 120)], 'month', 2)
    expect(rows.map((r) => r.group)).toEqual([false, false, true, true])
  })

  it('names the period above the rows', () => {
    // 24 December 2026 is a Thursday; the week began on Monday the 21st
    expect(periodLabel('week', '2026-12-24')).toBe('21-24 ธ.ค. 2569')
    expect(periodLabel('month', '2026-12-24')).toBe('ธันวาคม 2569')
    expect(periodLabel('year', '2026-12-24')).toBe('ปี 2569')
  })
})
