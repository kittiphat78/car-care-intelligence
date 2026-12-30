import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

import { updateEntry } from '@/features/records/api'
import { clearOutbox } from '@/features/records/outbox'
import { asksBeforeLeaving } from '@/lib/leave-guard'
import { HistoryScreen } from '../components/HistoryScreen'
import {
  activeFilterCount,
  amountsByMonth,
  calendarDays,
  countInRange,
  customerShares,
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
  heatOf,
  incomeSummary,
  jobsOf,
  movedTo,
  panelFilterCount,
  parseFilters,
  periodChoices,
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
    expect(f).toEqual({ year: 2026, month: 9, tab: 'expense', q: 'x', from: '2026-09-01', to: '', job: 'wash', day: '' })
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
    // The search stands beside the ตัวกรอง button, so its number does not count it
    expect(panelFilterCount({ ...base, q: 'x', job: 'wash' })).toBe(1)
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
    expect(groups[0].label).toBe('พฤ. 15 ต.ค.')
    expect(groups.map(jobsOf)).toEqual(['ขัด 1', 'ล้าง 1'])
    expect(jobsOf({ washCount: 6, polishCount: 2 })).toBe('ล้าง 6 ขัด 2')
  })

  it('keeps a chosen day only inside the month it belongs to', () => {
    const at = (query: string) => parseFilters(new URLSearchParams(query), NOW)
    expect(at('day=2026-10-15').day).toBe('2026-10-15')
    expect(filtersQuery(at('m=9&day=2026-09-02'), NOW)).toBe('m=9&day=2026-09-02')
    for (const query of ['m=9&day=2026-10-15', 'm=0&day=2026-10-15', 'day=15']) expect(at(query).day).toBe('')
  })

  it('goes to another month with the same search, without dates that are not in it', () => {
    const f = parseFilters(new URLSearchParams('q=x&job=wash&from=2026-10-02&to=2026-10-05&day=2026-10-03'), NOW)
    expect(movedTo(f, { year: 2026, month: 9 })).toMatchObject({ month: 9, q: 'x', job: 'wash', from: '', to: '', day: '' })
    expect(movedTo(f, { year: 2026, month: 0 })).toMatchObject({ month: 0, q: 'x', from: '2026-10-02', to: '2026-10-05', day: '' })
  })

  it('offers the months so far, newest first, and later ones only when they matter', () => {
    const now = { year: 2026, month: 3 }
    expect(periodChoices(now, 2025, now)).toEqual([
      { year: 2026, months: [3, 2, 1] },
      { year: 2025, months: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
    ])
    // Something is dated in April already; May is being looked at
    expect(periodChoices(now, 2026, now, 4)[0].months[0]).toBe(4)
    expect(periodChoices(now, 2026, { year: 2026, month: 5 })[0].months[0]).toBe(5)
    // A link to an older year is still in the list
    expect(periodChoices(now, 2025, { year: 2024, month: 5 }).map((y) => y.year)).toEqual([2026, 2025, 2024])
  })

  it('draws the days of the month from Monday, this month up to this week', () => {
    // 1 October 2026 is a Thursday: three empty places. Today is Thursday the 15th
    const now = calendarDays(2026, 10, '2026-10-15')
    expect(now.blanks).toBe(3)
    expect([now.days[0], now.days.at(-1)]).toEqual(['2026-10-01', '2026-10-18'])
    // Something dated later is not hidden
    expect(calendarDays(2026, 10, '2026-10-15', ['2026-10-25']).days.at(-1)).toBe('2026-10-25')
    // A month that is over is whole; this week never runs into the next month
    expect(calendarDays(2026, 9, '2026-10-15').days).toHaveLength(30)
    expect(calendarDays(2026, 12, '2026-12-31').days.at(-1)).toBe('2026-12-31')
  })

  it('shades a day by its share of the best one, and sums the months', () => {
    expect([0, 100, 333, 334, 667, 1000].map((n) => heatOf(n, 1000))).toEqual([1, 1, 1, 2, 3, 3])
    const months = amountsByMonth(groupByDay(records))
    expect(months).toHaveLength(12)
    expect([months[8], months[9]]).toEqual([100, 1600])
  })

  it('says whose cars the income of the month came from, adding up to all of it', () => {
    const rows = customerShares([...records, rec('4', '2026-10-02T03:00:00Z', { customer_name: ' เต็นท์ A ', type: 'polish', price: 900 })], 10)
    expect(rows.map((r) => [r.name, r.total, r.percent])).toEqual([
      ['เต็นท์ A', 1000, 40],
      ['ลูกค้าทั่วไป', 1500, 60],
    ])
    expect(rows[0]).toMatchObject({ washCount: 1, washAmount: 100, polishCount: 1, polishAmount: 900 })
    expect(customerShares(records, 5)).toEqual([])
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

/** A screen as wide as given, in rem like the layout */
function screenOf(rem: number) {
  const original = window.matchMedia
  window.matchMedia = ((query: string) => ({ matches: rem >= Number(/min-width: ([\d.]+)rem/.exec(query)?.[1] ?? Infinity), media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
  return () => {
    window.matchMedia = original
  }
}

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
  clearOutbox()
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

/** The total is in the page for the phone and for wider screens; the styles show one of them */
const monthTotal = (name: RegExp) => screen.getAllByRole('region', { name })[0]

describe('HistoryScreen', () => {
  it('shows the month total and the jobs grouped by day', async () => {
    await renderScreen()
    expect(screen.getByRole('heading', { level: 1, name: 'ประวัติ' })).toBeInTheDocument()
    expect(monthTotal(/รายรับรวม ตุลาคม 2569/)).toHaveTextContent('฿1,600')
    expect(screen.getByRole('region', { name: 'พฤ. 15 ต.ค.' })).toHaveTextContent('กข 1')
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
    expect(monthTotal(/รายรับรวม ตุลาคม 2569/)).toHaveTextContent('฿1,600')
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
    expect(monthTotal(/รายรับรวม กันยายน 2569/)).toBeInTheDocument()
  })

  it('renders one layout only: the list on phones, the table on wide screens (O-04)', async () => {
    await renderScreen()
    expect(screen.getByRole('region', { name: 'พฤ. 15 ต.ค.' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('shows only the table on a wide screen', async () => {
    const restore = screenOf(80)
    try {
      await renderScreen()
      expect(screen.getByRole('table', { name: 'รายการรายรับ' })).toHaveTextContent('กข 1')
      // A job with no name is the general customer, as on phones (QA DEF-15)
      expect(screen.getByRole('row', { name: /กข 1/ })).toHaveTextContent('ลูกค้าทั่วไป')
      expect(screen.queryByRole('region', { name: 'พฤ. 15 ต.ค.' })).toBeNull()
      expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['เวลา', 'ทะเบียน', 'ประเภทรถ', 'งาน', 'ลูกค้า', 'สถานะ', 'ราคา'])
    } finally {
      restore()
    }
  })

  it('opens a row beside the list where there is room, ready to change', async () => {
    const restore = screenOf(80)
    const pushState = vi.spyOn(window.history, 'pushState')
    try {
      await renderScreen()
      const row = screen.getByRole('button', { name: /กข 2/ })
      fireEvent.click(row)
      expect(row).toHaveAttribute('aria-pressed', 'true')
      const detail = screen.getByRole('region', { name: /^แก้ไขรายรับ กข 2/ })
      expect(within(detail).getByLabelText('ราคา')).toHaveValue('100')
      expect(within(detail).getByRole('radio', { name: 'ค้างชำระ' })).toHaveAttribute('aria-checked', 'true')
      expect(detail).toHaveTextContent('พ. 14 ต.ค. 10:00 น.')
      // No dialog, so nothing for the back button to close
      expect(pushState).not.toHaveBeenCalled()
      // Escape, the cross or the same row again: the calendar is back
      fireEvent.keyDown(window, { key: 'Escape' })
      expect(screen.queryByRole('region', { name: /กข 2/ })).toBeNull()
      expect(screen.getByRole('group', { name: 'ปฏิทินรายวัน' })).toBeInTheDocument()
    } finally {
      restore()
      pushState.mockRestore()
    }
  })

  it('saves in the card beside the list, which then shows what was saved', async () => {
    const restore = screenOf(80)
    let answer!: (value: unknown) => void
    vi.mocked(updateEntry).mockReset().mockReturnValue(new Promise((resolve) => (answer = resolve)) as never)
    try {
      await renderScreen()
      fireEvent.click(screen.getByRole('button', { name: /กข 2/ }))
      fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '340' } })
      fireEvent.click(screen.getByRole('button', { name: 'บันทึกการแก้ไข' }))
      expect(updateEntry).toHaveBeenCalledWith('records', '2', { price: 340 }, null)
      const detail = screen.getByRole('region', { name: /^แก้ไขรายรับ กข 2/ })
      expect(within(detail).getByText('กำลังส่ง')).toBeInTheDocument()
      expect(within(detail).getByLabelText('ราคา')).toHaveValue('340')
      expect(within(detail).getByRole('button', { name: 'บันทึกการแก้ไข' })).toBeDisabled()
      expect(screen.getByRole('row', { name: /กข 2/ })).toHaveTextContent('฿340')
      // The database says no: what was there before is back, in the row and in the card
      await act(async () => answer({ ok: false, error: appError('SERVER') }))
      expect(within(detail).getByLabelText('ราคา')).toHaveValue('100')
      expect(screen.getByRole('row', { name: /กข 2/ })).toHaveTextContent('฿100')
    } finally {
      restore()
    }
  })

  it('takes taps again only with the saved copy in the list, so none is lost when it comes', async () => {
    const restore = screenOf(80)
    vi.mocked(updateEntry).mockReset().mockResolvedValue({ ok: true, data: undefined } as never)
    try {
      await renderScreen()
      let arrive!: (value: unknown) => void
      api.loadPeriod.mockReturnValue(new Promise((resolve) => (arrive = resolve)))
      fireEvent.click(screen.getByRole('button', { name: /กข 2/ }))
      fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '340' } })
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'บันทึกการแก้ไข' })))
      // Saved, and the list is loading the new copy: the card is not open to taps yet
      const detail = screen.getByRole('region', { name: /^แก้ไขรายรับ กข 2/ })
      const waits = () => within(detail).getByLabelText('ราคา').closest('[inert]') !== null
      expect(within(detail).queryByText('กำลังส่ง')).toBeNull()
      expect(waits()).toBe(true)
      const saved = records.map((r) => (r.id === '2' ? { ...r, price: 340, updated_at: '2026-10-15T05:00:00Z' } : r))
      await act(async () => arrive({ records: { ok: true, data: saved }, expenses: { ok: true, data: expenses } }))
      expect(waits()).toBe(false)
      expect(within(detail).getByLabelText('ราคา')).toHaveValue('340')
      fireEvent.click(within(detail).getByRole('button', { name: 'ลบ' }))
      expect(screen.getByRole('alertdialog', { name: 'ลบ กข 2 ใช่ไหม' })).toBeInTheDocument()
    } finally {
      restore()
    }
  })

  it('asks before a change that is not saved is lost: another row, another tab, a link', async () => {
    const restore = screenOf(80)
    const discard = () => screen.getByRole('alertdialog', { name: 'ยกเลิกการแก้ไขใช่ไหม' })
    const type = (value: string) => fireEvent.change(screen.getByLabelText('ราคา'), { target: { value } })
    try {
      await renderScreen()
      fireEvent.click(screen.getByRole('button', { name: /กข 2/ }))
      type('250')
      fireEvent.click(screen.getByRole('button', { name: /กข 1/ }))
      fireEvent.click(within(discard()).getByRole('button', { name: 'กลับไปแก้ไข' }))
      expect(screen.getByRole('region', { name: /กข 2/ })).toBeInTheDocument()
      expect(screen.getByLabelText('ราคา')).toHaveValue('250')
      fireEvent.click(screen.getByRole('tab', { name: 'รายจ่าย' }))
      expect(screen.getByRole('tab', { name: 'รายรับ' })).toHaveAttribute('aria-selected', 'true')
      fireEvent.click(within(discard()).getByRole('button', { name: 'กลับไปแก้ไข' }))
      // Escape in a box of the card asks too
      // (used up, or a browser closes the question with the same press)
      expect(fireEvent.keyDown(screen.getByLabelText('ราคา'), { key: 'Escape' })).toBe(false)
      fireEvent.click(within(discard()).getByRole('button', { name: 'กลับไปแก้ไข' }))
      const go = vi.fn()
      act(() => expect(asksBeforeLeaving(go)).toBe(true))
      expect(go).not.toHaveBeenCalled()
      fireEvent.click(within(discard()).getByRole('button', { name: 'ยกเลิกการแก้ไข' }))
      await waitFor(() => expect(go).toHaveBeenCalled())
      // Put back as it was: nothing to ask about
      type('300')
      type('100')
      fireEvent.click(screen.getByRole('button', { name: /กข 1/ }))
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(screen.getByRole('region', { name: /กข 1/ })).toBeInTheDocument()
      expect(asksBeforeLeaving(go)).toBe(false)
    } finally {
      restore()
    }
  })

  it('opens the edit sheet at once on a phone', async () => {
    const pushState = vi.spyOn(window.history, 'pushState')
    await renderScreen()
    fireEvent.click(screen.getByRole('button', { name: /กข 2.*แตะเพื่อแก้ไข/ }))
    expect(pushState).toHaveBeenCalledWith(null, '', '/history?edit=income%3A2')
    pushState.mockRestore()
  })

  it('writes the amount in each day of the calendar, and a tap shows that day only', async () => {
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    const calendar = screen.getByRole('group', { name: 'ปฏิทินรายวัน' })
    expect(within(calendar).getAllByRole('button')).toHaveLength(2)
    expect(within(calendar).getByRole('button', { name: /^พฤ\. 15 ต\.ค\. ฿ ?1,500$/ })).toHaveAttribute('aria-current', 'date')
    fireEvent.click(within(calendar).getByRole('button', { name: /14 ต.ค./ }))
    expect(replaceState).toHaveBeenCalledWith(null, '', '/history?day=2026-10-14')
    replaceState.mockRestore()
  })

  it('moves over the days with the arrow keys, one stop for Tab', async () => {
    await renderScreen()
    const [wed, thu] = within(screen.getByRole('group', { name: 'ปฏิทินรายวัน' })).getAllByRole('button')
    // Today is the stop
    expect([wed.tabIndex, thu.tabIndex]).toEqual([-1, 0])
    thu.focus()
    fireEvent.keyDown(thu, { key: 'ArrowLeft' })
    expect(wed).toHaveFocus()
    expect([wed.tabIndex, thu.tabIndex]).toEqual([0, -1])
  })

  it('shows one day with a way back to the month', async () => {
    nav.search = 'day=2026-10-14'
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    expect(screen.getByRole('region', { name: 'พ. 14 ต.ค.' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'พฤ. 15 ต.ค.' })).toBeNull()
    expect(screen.getByRole('button', { name: /14 ต.ค. ฿ ?100/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'ดูทั้งเดือน' }))
    expect(replaceState).toHaveBeenCalledWith(null, '', '/history')
    replaceState.mockRestore()
  })

  it('says whose cars the income of the month came from, kept in the address', async () => {
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    fireEvent.click(screen.getByRole('button', { name: 'ลูกค้า' }))
    expect(replaceState).toHaveBeenCalledWith(null, '', '/history?view=cust')
    replaceState.mockRestore()
  })

  it('lists the customers for the whole month, whatever is searched for', async () => {
    nav.search = 'view=cust&job=wash'
    await renderScreen()
    const list = screen.getByRole('list', { name: 'รายรับแยกตามลูกค้า' })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([expect.stringMatching(/เต็นท์ A.*฿100/), expect.stringMatching(/ลูกค้าทั่วไป.*฿1,500/)])
    expect(screen.getByText('พบ 1 รายการ รวม ฿100')).toBeInTheDocument()
  })

  it('says how many more the search finds in the rest of the year', async () => {
    nav.search = 'q=' + encodeURIComponent('กข')
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    expect(screen.getByText('พบ 2 รายการ รวม ฿1,600')).toBeInTheDocument()
    expect(screen.getByText('เดือนอื่นในปี 2569 มีอีก 1 รายการ')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'ดูทั้งปี' }))
    expect(replaceState).toHaveBeenCalledWith(null, '', '/history?m=0&q=%E0%B8%81%E0%B8%82')
    replaceState.mockRestore()
  })

  it('does not end where the search finds nothing: other months of the year', async () => {
    nav.search = 'q=' + encodeURIComponent('กข 3')
    await renderScreen()
    expect(screen.getByText('ไม่พบในเดือนตุลาคม 2569')).toBeInTheDocument()
    expect(screen.getByText('เดือนอื่นในปี 2569 มีอีก 1 รายการ')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ดูทั้งปี' })).toBeInTheDocument()
  })

  it('chooses a month or a whole year from one list', async () => {
    nav.search = 'q=x'
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    const month = screen.getByRole('combobox', { name: 'เดือน' })
    expect(month).toHaveDisplayValue('ตุลาคม 2569')
    fireEvent.change(month, { target: { value: '2025-12' } })
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '/history?y=2025&m=12&q=x')
    fireEvent.change(month, { target: { value: '2026-0' } })
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '/history?m=0&q=x')
    replaceState.mockRestore()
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

  it('says nothing matched and offers to clear the search', async () => {
    nav.search = 'q=zzz'
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    // Nothing in the other months either
    expect(screen.getByText('ไม่พบในปี 2569')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ดูทั้งปี' })).toBeNull()
    fireEvent.click(screen.getByText('ล้างคำค้นหา'))
    expect(replaceState).toHaveBeenCalledWith(null, '', '/history')
    replaceState.mockRestore()
  })

  it('says nothing matched and offers to clear the filters', async () => {
    nav.search = 'from=2026-10-01&to=2026-10-02'
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderScreen()
    expect(screen.getByText('ไม่พบรายการที่ตรงกับตัวกรอง')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'ล้างตัวกรอง' }))
    expect(replaceState).toHaveBeenCalledWith(null, '', '/history')
    replaceState.mockRestore()
  })

  it('says how many rows the search found and their total (QA DEF-08)', async () => {
    nav.search = 'q=' + encodeURIComponent('เต็นท์')
    await renderScreen()
    const found = screen.getByText('พบ 1 รายการ รวม ฿100')
    expect(found.parentElement).toHaveAttribute('aria-live', 'polite')
    // The total stays the whole month's
    expect(monthTotal(/รายรับรวม ตุลาคม 2569/)).toHaveTextContent('฿1,600')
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
    fireEvent.click(screen.getByRole('button', { name: 'แสดงเพิ่ม (เหลือ 50)' }))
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
    const october = { year: 2026, month: 10 }
    expect(xlsx.exportToExcel).toHaveBeenCalledWith({ records, expenses }, { mode: 'bank', from: october, to: october, fileName: 'สรุปรายรับและรายจ่าย_ตุลาคม2569' })
    expect(screen.getByText('ส่งออก 4 รายการแล้ว')).toBeInTheDocument()
  })

  it('makes the internal file for several months, whole years included', async () => {
    nav.search = 'm=0&export=1'
    await renderScreen()
    const dialog = screen.getByRole('dialog', { name: 'ส่งออก Excel' })
    // The whole year on screen: from its first month to the newest one there is to choose
    expect(within(dialog).getByLabelText('ตั้งแต่')).toHaveValue('2026-1')
    expect(within(dialog).getByLabelText('ถึง')).toHaveValue('2026-10')
    fireEvent.change(within(dialog).getByLabelText('ตั้งแต่'), { target: { value: '2025-12' } })
    fireEvent.click(within(dialog).getByRole('radio', { name: /^ฉบับภายใน/ }))
    api.loadExportRange.mockResolvedValueOnce({ ok: true, data: { records, expenses } })
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'ดาวน์โหลด Excel' }))
    })
    expect(api.loadExportRange).toHaveBeenLastCalledWith(2025, 12, 2026, 10)
    expect(xlsx.exportToExcel).toHaveBeenLastCalledWith(expect.anything(), {
      mode: 'internal', from: { year: 2025, month: 12 }, to: { year: 2026, month: 10 }, fileName: 'รายงานภายใน_ตั้งแต่ธันวาคม2568_ถึงตุลาคม2569',
    })
  })

  it('says when the chosen months are empty, and has nothing to download', async () => {
    nav.search = 'export=1'
    await renderScreen()
    fireEvent.change(screen.getByLabelText('ตั้งแต่'), { target: { value: '2026-1' } })
    fireEvent.change(screen.getByLabelText('ถึง'), { target: { value: '2026-1' } })
    expect(screen.getByRole('dialog', { name: 'ส่งออก Excel' })).toHaveTextContent('ไม่มีข้อมูลในช่วงที่เลือก')
    expect(screen.getByRole('button', { name: 'ดาวน์โหลด Excel' })).toBeDisabled()
  })

  it('refuses an end month before the start month', async () => {
    nav.search = 'export=1'
    await renderScreen()
    fireEvent.change(screen.getByLabelText('ถึง'), { target: { value: '2026-9' } })
    expect(screen.getByText('เดือนสิ้นสุดต้องไม่ก่อนเดือนเริ่มต้น')).toBeInTheDocument()
    expect(screen.getByLabelText('ถึง')).toHaveAccessibleDescription('เดือนสิ้นสุดต้องไม่ก่อนเดือนเริ่มต้น')
    expect(screen.getByLabelText('ถึง')).toBeInvalid()
    expect(screen.getByRole('button', { name: 'ดาวน์โหลด Excel' })).toBeDisabled()
  })
})
