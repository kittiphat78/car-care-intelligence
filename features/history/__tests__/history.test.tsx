import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appError } from '@/lib/errors'
import { ToastProvider } from '@/components/ui/Toast'
import type { Expense, Record as AppRecord } from '@/types'

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), search: '' }))
vi.mock('next/navigation', () => ({
  useRouter: () => nav,
  usePathname: () => '/history',
  useSearchParams: () => new URLSearchParams(nav.search),
}))
const api = vi.hoisted(() => ({ loadPeriod: vi.fn(), loadExportRange: vi.fn() }))
vi.mock('../api', () => api)
vi.mock('@/features/records/api', () => ({ getEntry: vi.fn(), updateEntry: vi.fn(), deleteEntry: vi.fn(), countVisitsByPlate: vi.fn(), listCustomerNames: vi.fn().mockResolvedValue({ ok: true, data: [] }) }))
vi.mock('@/lib/observability', () => ({ reportAppError: vi.fn() }))
const xlsx = vi.hoisted(() => ({ exportToExcel: vi.fn() }))
vi.mock('@/lib/export', () => xlsx)

import { HistoryScreen } from '../components/HistoryScreen'
import {
  activeFilterCount,
  countInRange,
  dateRangeError,
  firstRows,
  groupsTotal,
  periodDays,
  exportFileName,
  exportRangeError,
  filterIncome,
  filterParams,
  filtersQuery,
  groupByDay,
  incomeSummary,
  parseFilters,
} from '../logic'

const NOW = new Date('2026-10-15T05:00:00Z')
const rec = (id: string, at: string, over: Partial<AppRecord> = {}): AppRecord =>
  ({ id, created_at: at, type: 'wash', plate: `กข ${id}`, services: ['', '', ''], price: 100, seq_number: 1, payment_status: 'paid', job_status: 'done', customer_name: '', ...over }) as AppRecord
const exp = (id: string, at: string, over: Partial<Expense> = {}): Expense => ({ id, created_at: at, title: 'ค่าน้ำยา', amount: 50, note: null, ...over })

const records = [
  rec('1', '2026-10-14T23:30:00Z', { type: 'polish', price: 1500 }), // 15 Oct 06:30 Bangkok
  rec('2', '2026-10-14T03:00:00Z', { customer_name: 'เต็นท์ A', payment_status: 'unpaid' }),
  rec('3', '2026-09-30T03:00:00Z'),
]
const expenses = [exp('e1', '2026-10-10T03:00:00Z')]

describe('history rules', () => {
  it('reads filters from the URL and writes back only what differs from the defaults', () => {
    const f = parseFilters(new URLSearchParams('m=9&tab=expense&q=x&from=2026-09-01&job=wash'), NOW)
    expect(f).toEqual({ year: 2026, month: 9, tab: 'expense', q: 'x', from: '2026-09-01', to: '', job: 'wash' })
    // the job filter only applies to income, so it is not written for the expense tab
    expect(filtersQuery(f, NOW)).toBe('m=9&tab=expense&q=x&from=2026-09-01')
    expect(filtersQuery({ ...f, tab: 'income', job: 'polish' }, NOW)).toBe('m=9&q=x&from=2026-09-01&job=polish')
    expect(parseFilters(new URLSearchParams('y=1999&m=13'), NOW)).toMatchObject({ year: 2026, month: 10 })
  })

  it('keeps only the filter parameters, so opening a dialog does not change the filters (UX-04)', () => {
    expect(filterParams(new URLSearchParams('m=0&edit=income:r1&q=กข&export=1'))).toBe(filterParams(new URLSearchParams('m=0&q=กข')))
    expect(filterParams(new URLSearchParams('edit=income:r1'))).toBe('')
  })

  it('treats a date range as whole Bangkok days, including 00:00–06:59 (ER-10)', () => {
    const f = { ...parseFilters(new URLSearchParams(), NOW), from: '2026-10-15', to: '2026-10-15' }
    expect(filterIncome(records, f).map((r) => r.id)).toEqual(['1'])
  })

  it('finds by plate, customer or note, and by job type', () => {
    const base = parseFilters(new URLSearchParams(), NOW)
    expect(filterIncome(records, { ...base, q: 'เต็นท์' }).map((r) => r.id)).toEqual(['2'])
    expect(filterIncome(records, { ...base, job: 'polish' }).map((r) => r.id)).toEqual(['1'])
    expect(activeFilterCount({ ...base, q: 'x', job: 'wash' })).toBe(2)
  })

  it('finds a plate however spaces and dashes were typed (QA DEF-04)', () => {
    const base = parseFilters(new URLSearchParams(), NOW)
    const plates = [rec('a', '2026-10-14T03:00:00Z', { plate: 'กล6166' }), rec('b', '2026-10-14T04:00:00Z', { plate: 'กล 6166' })]
    for (const q of ['กล6166', 'กล 6166', 'กล-6166', 'กล 61']) {
      expect(filterIncome(plates, { ...base, q }).map((r) => r.id).sort()).toEqual(['a', 'b'])
    }
  })

  it('sums the month and groups by day, newest first', () => {
    expect(incomeSummary(records, 10)).toMatchObject({ total: 1600, washCount: 1, polishCount: 1, unpaidTotal: 100 })
    const groups = groupByDay(records.slice(0, 2))
    expect(groups.map((g) => [g.day, g.total])).toEqual([
      ['2026-10-15', 1500],
      ['2026-10-14', 100],
    ])
    expect(groups[0].label).toBe('15 ต.ค. 2569 · วันพฤหัสบดี')
  })

  it('checks the export range and names the file', () => {
    expect(exportRangeError({ year: 2026, month: 10 }, { year: 2026, month: 9 })).toBe('เดือนสิ้นสุดต้องไม่ก่อนเดือนเริ่มต้น')
    expect(exportFileName('bank', { year: 2026, month: 10 }, { year: 2026, month: 10 })).toBe('สรุปรายรับและรายจ่าย_ตุลาคม2569')
    expect(exportFileName('internal', { year: 2026, month: 9 }, { year: 2026, month: 10 })).toBe('รายงานภายใน_ตั้งแต่กันยายน2569_ถึงตุลาคม2569')
    expect(countInRange(records, expenses, 2026, { year: 2026, month: 10 }, { year: 2026, month: 10 })).toBe(3)
    expect(countInRange(records, expenses, 2026, { year: 2025, month: 10 }, { year: 2026, month: 10 })).toBeNull()
  })

  it('shows whole days, a step of rows at a time, and counts what is left (QA DEF-14)', () => {
    const groups = groupByDay(records)
    expect(firstRows(groups, 1)).toEqual({ shown: groups.slice(0, 1), hidden: 2 })
    expect(firstRows(groups, 2)).toEqual({ shown: groups.slice(0, 2), hidden: 1 })
    expect(firstRows(groups, 10)).toEqual({ shown: groups, hidden: 0 })
  })

  it('totals what the filters found (QA DEF-08)', () => {
    expect(groupsTotal(groupByDay(records))).toEqual({ count: 3, total: 1700 })
    expect(groupsTotal([])).toEqual({ count: 0, total: 0 })
  })

  it('knows the days of the period shown and a range the wrong way round (QA DEF-10)', () => {
    expect(periodDays({ year: 2026, month: 2 })).toEqual({ first: '2026-02-01', last: '2026-02-28' })
    expect(periodDays({ year: 2026, month: 12 })).toEqual({ first: '2026-12-01', last: '2026-12-31' })
    expect(periodDays({ year: 2026, month: 0 })).toEqual({ first: '2026-01-01', last: '2026-12-31' })
    expect(dateRangeError('2026-10-14', '2026-10-10')).toBe('วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มต้น')
    expect(dateRangeError('2026-10-10', '2026-10-10')).toBeNull()
    expect(dateRangeError('2026-10-10', '')).toBeNull()
  })
})

async function renderScreen() {
  await act(async () => {
    render(
      <ToastProvider>
        <HistoryScreen />
      </ToastProvider>,
    )
  })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  window.history.replaceState(null, '', '/history')
  nav.push.mockReset()
  nav.replace.mockReset()
  nav.search = ''
  api.loadPeriod.mockReset().mockResolvedValue({ records: { ok: true, data: records }, expenses: { ok: true, data: expenses } })
  api.loadExportRange.mockReset()
  xlsx.exportToExcel.mockReset().mockResolvedValue(undefined)
  return () => vi.useRealTimers()
})

describe('HistoryScreen', () => {
  it('shows the month total and the jobs grouped by day', async () => {
    await renderScreen()
    expect(screen.getByRole('heading', { level: 1, name: 'ประวัติ' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /รายรับรวม ตุลาคม 2569/ })).toHaveTextContent('฿1,600')
    expect(screen.getByRole('region', { name: '15 ต.ค. 2569 · วันพฤหัสบดี' })).toHaveTextContent('กข 1')
    expect(screen.queryByText('กข 3')).toBeNull()
  })

  it('shows the month the server page loaded and asks only for the rest of the year (ADR-31)', async () => {
    const month = { year: 2026, month: 10, records: { ok: true as const, data: records }, expenses: { ok: true as const, data: expenses } }
    await act(async () => {
      render(
        <ToastProvider>
          <HistoryScreen initial={{ value: month, takenAt: Date.now() }} />
        </ToastProvider>,
      )
    })
    expect(screen.getByRole('region', { name: /รายรับรวม ตุลาคม 2569/ })).toHaveTextContent('฿1,600')
    expect(api.loadPeriod.mock.calls).toEqual([[2026, 0]])
  })

  it('loads the month shown first, then its year; another month of that year loads nothing (P2)', async () => {
    // A new element each time: the same one would let React skip the render
    const screenEl = () => (
      <ToastProvider>
        <HistoryScreen />
      </ToastProvider>
    )
    let view!: ReturnType<typeof render>
    await act(async () => {
      view = render(screenEl())
    })
    expect(api.loadPeriod.mock.calls).toEqual([
      [2026, 10],
      [2026, 0],
    ])
    nav.search = 'm=9'
    await act(async () => {
      view.rerender(screenEl())
    })
    expect(api.loadPeriod).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('region', { name: /รายรับรวม กันยายน 2569/ })).toBeInTheDocument()
  })

  it('renders one layout only: the list on phones, the table on wide screens (O-04)', async () => {
    await renderScreen()
    expect(screen.getByRole('region', { name: '15 ต.ค. 2569 · วันพฤหัสบดี' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('shows only the table on a wide screen', async () => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({ matches: query === '(min-width: 1280px)', media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
    try {
      await renderScreen()
      expect(screen.getByRole('table', { name: 'รายการรายรับ' })).toHaveTextContent('กข 1')
      // A job with no name is the general customer, as on phones (QA DEF-15)
      expect(screen.getByRole('row', { name: /กข 1/ })).toHaveTextContent('ลูกค้าทั่วไป')
      expect(screen.queryByRole('region', { name: '15 ต.ค. 2569 · วันพฤหัสบดี' })).toBeNull()
    } finally {
      window.matchMedia = original
    }
  })

  it('keeps the tab in the URL, with no server request', async () => {
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    fireEvent.click(screen.getByRole('tab', { name: 'รายจ่าย' }))
    expect(replaceState).toHaveBeenCalledWith(null, '', '/history?tab=expense')
    expect(nav.replace).not.toHaveBeenCalled()
    replaceState.mockRestore()
  })

  it('updates the search in the URL after typing stops', async () => {
    vi.useRealTimers()
    vi.useFakeTimers({ now: NOW })
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'กข 2' } })
    expect(replaceState).not.toHaveBeenCalled()
    await act(async () => {
      vi.advanceTimersByTime(300)
    })
    expect(replaceState).toHaveBeenCalledWith(null, '', '/history?q=%E0%B8%81%E0%B8%82+2')
    replaceState.mockRestore()
  })

  it('says nothing matched and offers to clear the filters', async () => {
    nav.search = 'q=zzz'
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    expect(screen.getByText('ไม่พบรายการที่ตรงกับ “zzz”')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'ล้างตัวกรอง' })[0])
    expect(replaceState).toHaveBeenCalledWith(null, '', '/history')
    replaceState.mockRestore()
  })

  it('says how many rows the search found and their total (QA DEF-08)', async () => {
    nav.search = 'q=' + encodeURIComponent('เต็นท์')
    await renderScreen()
    expect(screen.getByRole('status')).toHaveTextContent('พบ 1 รายการ · รวม ฿100')
    // The summary stays the whole month's
    expect(screen.getByRole('region', { name: /รายรับรวม ตุลาคม 2569/ })).toHaveTextContent('฿1,600')
  })

  it('says the date range is the wrong way round, in Thai dates, inside the month shown (QA DEF-07, DEF-10)', async () => {
    nav.search = 'from=2026-10-14&to=2026-10-10'
    await renderScreen()
    const from = screen.getByLabelText('ตั้งแต่วันที่')
    const to = screen.getByLabelText('ถึงวันที่')
    expect(from).toHaveAttribute('min', '2026-10-01')
    expect(to).toHaveAttribute('max', '2026-10-31')
    expect(from).toHaveAccessibleDescription('14 ต.ค. 2569')
    expect(to).toHaveAccessibleDescription(/วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มต้น/)
    expect(to).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows a long period a step at a time (QA DEF-14)', async () => {
    // 5 jobs a day on 30 days of October
    const many = Array.from({ length: 150 }, (_, i) => rec(`m${i}`, `2026-10-${String(1 + Math.floor(i / 5)).padStart(2, '0')}T0${i % 5}:00:00Z`))
    api.loadPeriod.mockResolvedValue({ records: { ok: true, data: many }, expenses: { ok: true, data: [] } })
    await renderScreen()
    // Newest days first: 1 October is past the first 100 rows
    expect(screen.queryByText('กข m0')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'แสดงเพิ่ม (เหลืออีก 50 รายการ)' }))
    expect(screen.queryByRole('button', { name: /แสดงเพิ่ม/ })).toBeNull()
    expect(screen.getByText('กข m0')).toBeInTheDocument()
    // It draws 150 rows: slow when the whole suite runs at once
  }, 20_000)

  it('shows a load error above the list, not ฿0', async () => {
    api.loadPeriod.mockResolvedValue({ records: { ok: false, error: appError('NETWORK') }, expenses: { ok: true, data: [] } })
    await renderScreen()
    expect(screen.getByRole('alert')).toHaveTextContent('โหลดประวัติไม่สำเร็จ')
    expect(screen.queryByText('฿0')).toBeNull()
  })

  it('exports the chosen months and builds no file from partial data (ER-07)', async () => {
    nav.search = 'export=1'
    api.loadExportRange.mockResolvedValueOnce({ ok: false, error: appError('ROW_LIMIT') })
    await renderScreen()
    const dialog = screen.getByRole('dialog', { name: 'ส่งออก Excel' })
    expect(dialog).toHaveTextContent('พบ 3 รายการ')
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'ดาวน์โหลด Excel' }))
    })
    expect(within(dialog).getByRole('alert')).toHaveTextContent('ส่งออกไม่สำเร็จ')
    expect(xlsx.exportToExcel).not.toHaveBeenCalled()

    api.loadExportRange.mockResolvedValueOnce({ ok: true, data: { records, expenses } })
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'ดาวน์โหลด Excel' }))
    })
    expect(xlsx.exportToExcel).toHaveBeenCalledWith({ records, expenses }, 'สรุปรายรับและรายจ่าย_ตุลาคม2569', 'bank')
    expect(screen.getByRole('status')).toHaveTextContent('ส่งออก 4 รายการแล้ว')
  })

  it('refuses an end month before the start month', async () => {
    nav.search = 'export=1'
    await renderScreen()
    fireEvent.change(screen.getByLabelText('ถึง: เดือน'), { target: { value: '9' } })
    expect(screen.getByText('เดือนสิ้นสุดต้องไม่ก่อนเดือนเริ่มต้น')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ดาวน์โหลด Excel' })).toBeDisabled()
  })
})
