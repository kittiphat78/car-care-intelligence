import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appError } from '@/lib/errors'
import { ToastProvider } from '@/components/ui/Toast'
import type { Record as AppRecord } from '@/types'
import type { WeatherData } from '@/hooks/useWeather'

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn(), search: '' }))
vi.mock('next/navigation', () => ({
  useRouter: () => nav,
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(nav.search),
}))

const channel = { on: () => channel, subscribe: () => channel }
vi.mock('@/lib/supabase', () => ({ supabase: { channel: () => channel, removeChannel: vi.fn() } }))
const sky = vi.hoisted(() => ({ data: null as WeatherData | null, refetch: vi.fn(), isRefetching: false }))
vi.mock('@/hooks/useWeather', () => ({ useWeather: () => sky }))
vi.mock('@/lib/observability', () => ({ reportAppError: vi.fn() }))
vi.mock('@/features/records/api', () => ({ getEntry: vi.fn(), updateEntry: vi.fn(), deleteEntry: vi.fn(), countVisitsByPlate: vi.fn(), listCustomerNames: vi.fn().mockResolvedValue({ ok: true, data: [] }) }))

const load = vi.hoisted(() => ({ loadDashboard: vi.fn() }))
vi.mock('../api', () => load)

import { DashboardScreen } from '../components/DashboardScreen'
import DashboardLoading from '@/app/(app)/loading'
import { RECENT_MS } from '@/lib/data-store'
import { addDays, bangkokToday } from '@/lib/time/bangkok'
import { periodLabel, type CustomerTimePeriod } from '../logic'

const ok = <T,>(data: T) => ({ ok: true as const, data })
const failed = { ok: false as const, error: appError('NETWORK') }
const today = { totalIncome: 500, paidIncome: 350, unpaidIncome: 150, expense: 100, washCount: 3, polishCount: 1, yesterdayIncome: 400 }
const row = (id: string, at: string, over: Partial<AppRecord> = {}): AppRecord =>
  ({ id, created_at: at, type: 'wash', plate: `กข ${id}`, services: ['รถเก๋ง', '', ''], price: 150, seq_number: 1, payment_status: 'paid', job_status: 'done', ...over }) as AppRecord
const p = (washCount: number, washAmount: number, polishCount = 0, polishAmount = 0): CustomerTimePeriod => ({ washCount, washAmount, polishCount, polishAmount, total: washAmount + polishAmount })

function data(over = {}) {
  return {
    todayRecords: ok([row('1', '2026-10-15T01:00:00Z'), row('2', '2026-10-15T04:00:00Z', { payment_status: 'unpaid', customer_name: 'เต็นท์ A' })]),
    today: ok(today),
    series: ok([{ day: bangkokToday(), income: 500, expense: 100 }]),
    customers: ok([
      { key: 'เต็นท์ A', week: p(2, 600), month: p(4, 1200, 1, 1500), year: p(9, 2700, 2, 3000) },
      { key: '', week: p(1, 200), month: p(3, 900), year: p(3, 900) },
    ]),
    unpaidRecords: ok([row('2', '2026-10-15T04:00:00Z', { payment_status: 'unpaid', customer_name: 'เต็นท์ A' })]),
    ...over,
  }
}

async function renderScreen() {
  await act(async () => {
    render(
      <ToastProvider>
        <DashboardScreen />
      </ToastProvider>,
    )
  })
}

// Phones and wide screens show what is owed in different places; CSS hides one of the two,
// which jsdom does not know
const owedLinks = () => screen.getAllByRole('link', { name: /^ค้างชำระ/ })

beforeEach(() => {
  nav.push.mockReset()
  nav.search = ''
  sky.data = null
  sky.isRefetching = false
  sky.refetch.mockReset()
  load.loadDashboard.mockReset().mockResolvedValue(data())
  sessionStorage.clear()
})

describe('DashboardScreen', () => {
  // The first render loads the whole dashboard module graph; in a full parallel run with
  // the local Supabase env it took 4.9 s on develop already (limit 5 s), so it gets more time
  it('shows cash today, what is owed and today’s jobs newest first', { timeout: 15_000 }, async () => {
    await renderScreen()
    expect(screen.getByRole('heading', { level: 1, name: /^ภาพรวม .+ \d{4}$/ })).toBeInTheDocument()
    const net = screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })
    expect(net).toHaveTextContent('฿250')
    expect(net).toHaveTextContent('รับเงินแล้ว ฿350 รายจ่าย ฿100')
    expect(owedLinks()).toHaveLength(2)
    for (const link of owedLinks()) {
      expect(link).toHaveAttribute('href', '/debts')
      expect(link).toHaveTextContent('฿150')
      expect(link).toHaveTextContent('1 ราย 1 คัน')
    }
    const list = screen.getByRole('region', { name: 'รายการวันนี้' })
    expect(list).toHaveTextContent('฿500')
    expect(list).toHaveTextContent('+25% จากเมื่อวาน')
    const rows = within(list).getAllByRole('button', { name: /แตะเพื่อแก้ไข/ })
    // The name is the text on screen in the same order, plus a hint (WCAG 2.5.3 Label in Name)
    expect(rows[0]).toHaveAccessibleName('กข 2 ล้างรถ เต็นท์ A ฿150 ค้างชำระ แตะเพื่อแก้ไข')
    expect(rows[1]).toHaveAccessibleName('กข 1 ล้างรถ ฿150 ชำระแล้ว แตะเพื่อแก้ไข')
  })

  it('shows income of the month, the week and the day, and whose cars it came from', async () => {
    await renderScreen()
    const month = screen.getByRole('region', { name: 'รายรับเดือนนี้' })
    expect(month).toHaveTextContent('฿3,600')
    expect(month).toHaveTextContent('ล้าง 7 ขัด 1 ลูกค้า 1 ราย')
    expect(month).toHaveTextContent('สัปดาห์นี้฿800ล้าง 3 ขัด 0')
    expect(month).toHaveTextContent('วันนี้฿500ล้าง 3 ขัด 1')
    const customers = screen.getByRole('region', { name: 'รายรับตามลูกค้า' })
    expect(customers).toHaveTextContent(`${periodLabel('month', bangkokToday())} รวม ฿3,600`)
    const rows = within(within(customers).getByRole('list', { name: 'รายรับแยกตามลูกค้า' })).getAllByRole('listitem')
    expect(rows.map((r) => r.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'เต็นท์ A ฿2,700 ล้าง 4 คัน ฿1,200 ขัด 1 คัน ฿1,500 75%',
      'ลูกค้าทั่วไป ฿900 ล้าง 3 คัน ฿900 25%',
    ])
    fireEvent.click(within(customers).getByRole('radio', { name: 'สัปดาห์' }))
    expect(customers).toHaveTextContent(`${periodLabel('week', bangkokToday())} รวม ฿800`)
  })

  it('gives every day of the chart in a table too, today first', async () => {
    await renderScreen()
    const chart = screen.getByRole('region', { name: 'รายรับ-รายจ่าย' })
    expect(within(chart).getByRole('img', { name: 'รายรับและรายจ่าย 7 วันล่าสุด' })).toBeInTheDocument()
    fireEvent.click(within(chart).getByRole('radio', { name: '30 วัน' }))
    fireEvent.click(within(chart).getAllByRole('button', { name: 'ดูเป็นตาราง' })[0])
    const rows = within(within(chart).getByRole('table', { name: 'รายรับและรายจ่าย 30 วันล่าสุด' })).getAllByRole('row')
    expect(rows).toHaveLength(31)
    expect(rows[1]).toHaveTextContent('฿500฿100')
    expect(within(chart).getAllByRole('button', { name: 'ดูเป็นกราฟ' })).toHaveLength(2)
  })

  it('says in words that more was paid out than came in', async () => {
    load.loadDashboard.mockResolvedValue(data({ today: ok({ ...today, paidIncome: 130, expense: 600 }) }))
    await renderScreen()
    const net = screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })
    expect(net).toHaveTextContent('−฿470')
    expect(net).toHaveTextContent('จ่ายมากกว่ารับ ฿470')
  })

  it('shows the figures the server page loaded, without asking again (ADR-31)', async () => {
    const day = bangkokToday()
    await act(async () => {
      render(
        <ToastProvider>
          <DashboardScreen initial={{ value: { day, data: data() }, takenAt: Date.now() }} />
        </ToastProvider>,
      )
    })
    expect(screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })).toHaveTextContent('฿250')
    expect(load.loadDashboard).not.toHaveBeenCalled()
  })

  it('keeps a place for what is owed while loading, so the parts below do not jump (O-09)', async () => {
    load.loadDashboard.mockReturnValue(new Promise(() => {}))
    await renderScreen()
    expect(screen.getAllByText('กำลังโหลดยอดค้างชำระ')).toHaveLength(2)
  })

  it('opens the edit dialog through the URL so the back button closes it, with no server request', async () => {
    const pushState = vi.spyOn(window.history, 'pushState')
    await renderScreen()
    fireEvent.click(screen.getAllByRole('button', { name: /แตะเพื่อแก้ไข/ })[0])
    expect(pushState).toHaveBeenCalledWith(null, '', '/?edit=income%3A2')
    expect(nav.push).not.toHaveBeenCalled()
    pushState.mockRestore()
  })

  it('shows the figures of the last visit at once, then a fresh copy', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
    await renderScreen()
    cleanup()
    now.mockReturnValue(1000 + RECENT_MS)
    load.loadDashboard.mockReturnValue(new Promise(() => {}))
    await renderScreen()
    // No skeleton: the kept figures, while the ⟳ button says it is updating
    expect(screen.queryByText('กำลังโหลดยอดค้างชำระ')).toBeNull()
    expect(screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })).toHaveTextContent('฿250')
    expect(screen.getByRole('button', { name: /^กำลังอัปเดต ล่าสุด \d\d:\d\d$/ })).toBeInTheDocument()
    now.mockRestore()
  })

  it('uses figures that arrived a moment ago (a prefetch on the tap) without asking again (ADR-29)', async () => {
    await renderScreen()
    cleanup()
    load.loadDashboard.mockClear()
    await renderScreen()
    expect(load.loadDashboard).not.toHaveBeenCalled()
    expect(screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })).toHaveTextContent('฿250')
  })

  it('asks for new figures and the weather when told to, and says when they are here', async () => {
    await renderScreen()
    load.loadDashboard.mockClear()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^อัปเดตข้อมูล ล่าสุด \d\d:\d\d$/ }))
    })
    expect(load.loadDashboard).toHaveBeenCalledTimes(1)
    expect(sky.refetch).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('อัปเดตข้อมูลแล้ว'))
  })

  it('shows an error in the failing part only, never ฿0', async () => {
    load.loadDashboard.mockResolvedValue(data({ today: failed }))
    await renderScreen()
    const net = screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })
    expect(within(net).getByRole('alert')).toHaveTextContent('โหลดยอดวันนี้ไม่สำเร็จ')
    expect(net).not.toHaveTextContent('฿0')
    expect(screen.getByRole('region', { name: 'รายการวันนี้' })).toHaveTextContent('กข 1')
  })

  it('says once that nothing came, and still leads to the other pages', async () => {
    load.loadDashboard.mockResolvedValue({ todayRecords: failed, today: failed, series: failed, customers: failed, unpaidRecords: failed })
    await renderScreen()
    expect(screen.getByRole('heading', { level: 1, name: /^ภาพรวม/ })).toBeInTheDocument()
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent('โหลดยอดวันนี้ไม่สำเร็จ')
    expect(screen.getByRole('link', { name: 'เพิ่มเติม' })).toHaveAttribute('href', '/more')
  })

  it('invites the first job on an empty day and says nothing is owed, in the same place (D-09)', async () => {
    load.loadDashboard.mockResolvedValue(data({ todayRecords: ok([]), unpaidRecords: ok([]), today: ok({ ...today, totalIncome: 0, paidIncome: 0, washCount: 0, polishCount: 0 }) }))
    await renderScreen()
    expect(screen.getByText('ยังไม่มีงานวันนี้')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'บันทึกคันแรก' })).toHaveAttribute('href', '/add')
    expect(screen.getAllByText('ไม่มียอดค้าง')).toHaveLength(2)
    expect(screen.queryByRole('link', { name: /ค้างชำระ/ })).toBeNull()
  })

  it('highlights the record just saved on /add', async () => {
    load.loadDashboard.mockResolvedValue(data({ todayRecords: ok([row('9', '2026-10-15T05:00:00Z', { client_request_id: 'req-9' })]) }))
    sessionStorage.setItem('car-care-last-saved', 'req-9')
    await renderScreen()
    expect(screen.getByRole('button', { name: /กข 9/ })).toHaveAttribute('data-highlight', 'true')
    expect(sessionStorage.getItem('car-care-last-saved')).toBeNull()
  })

  it('shows the first five cars and the rest on request', async () => {
    const many = Array.from({ length: 7 }, (_, i) => row(String(i + 1), `2026-10-15T0${i + 1}:00:00Z`))
    load.loadDashboard.mockResolvedValue(data({ todayRecords: ok(many) }))
    await renderScreen()
    const items = within(screen.getByRole('region', { name: 'รายการวันนี้' })).getAllByRole('listitem')
    // Only phones leave them out (max-md); wide screens show the whole day
    expect(items.map((li) => li.className.includes('max-md:hidden'))).toEqual([false, false, false, false, false, true, true])
    const more = screen.getByRole('button', { name: 'ดูทั้งหมด (7)' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(more)
    expect(items.every((li) => !li.className.includes('max-md:hidden'))).toBe(true)
    expect(screen.getByRole('button', { name: 'แสดงน้อยลง' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('opens a car from its picture in the yard, and keeps the pictures out of the keyboard’s way', async () => {
    const pushState = vi.spyOn(window.history, 'pushState')
    await renderScreen()
    const pictures = [...document.querySelectorAll<HTMLButtonElement>('[aria-hidden="true"] button')]
    // Both cars, in the yard (phones) and along the kerb (wide)
    expect(pictures).toHaveLength(4)
    expect(pictures.every((b) => b.tabIndex === -1)).toBe(true)
    fireEvent.click(pictures.find((b) => b.textContent?.includes('กข 1'))!)
    expect(pushState).toHaveBeenCalledWith(null, '', '/?edit=income%3A1')
    pushState.mockRestore()
  })
})

describe('the weather', () => {
  const weather: WeatherData = {
    sky: 'sun', condition: 'แดดจ้า', temp: 29, feelsLike: 32, humidity: 58, windSpeed: 8, prob: 10,
    aqi: 48, aqiStatus: { label: 'ดี' }, message: 'ฟ้าโปร่ง ลูกค้าน่าจะเยอะ เตรียมคนและน้ำยาไว้', lastUpdated: '14:32',
  }

  it('says the temperature, and the chance of rain instead when rain is likely', async () => {
    sky.data = weather
    await renderScreen()
    expect(screen.getByRole('button', { name: 'อากาศ 29 องศา โอกาสฝน 10%' })).toHaveTextContent('29°')
    cleanup()
    sky.data = { ...weather, prob: 60 }
    await renderScreen()
    expect(screen.getByRole('button', { name: 'อากาศ 29 องศา โอกาสฝน 60%' })).toBeInTheDocument()
  })

  it('opens a box with the rest and one button to close it', async () => {
    sky.data = weather
    await renderScreen()
    fireEvent.click(screen.getByRole('button', { name: /^อากาศ 29/ }))
    const box = screen.getByRole('dialog', { name: /^อากาศ/ })
    for (const text of ['29°', 'แดดจ้า', weather.message, 'รู้สึกเหมือน32°', 'ลม8 กม./ชม.', 'คุณภาพอากาศ (AQI)48 ดี', 'อัปเดต 14:32 น.']) expect(box).toHaveTextContent(text)
    fireEvent.click(within(box).getByRole('button', { name: 'อัปเดตอากาศ' }))
    expect(sky.refetch).toHaveBeenCalled()
    fireEvent.click(within(box).getByRole('button', { name: 'ปิด' }))
    expect(screen.queryByRole('dialog', { name: /^อากาศ/ })).toBeNull()
  })

  it('says it is loading before the first answer, not that it failed', async () => {
    sky.isRefetching = true
    await renderScreen()
    expect(screen.getByRole('button', { name: 'กำลังโหลดข้อมูลอากาศ' })).toBeInTheDocument()
  })
})

describe('the page while the server answers', () => {
  it('is the same shop with blocks in place of the figures, and no date it cannot know', () => {
    render(<DashboardLoading />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^ภาพรวม$/)
    expect(screen.getByRole('status')).toHaveTextContent('กำลังโหลด')
    expect(screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })).not.toHaveTextContent('฿')
    expect(document.body.textContent).not.toContain('฿')
    expect(document.body.textContent).not.toContain(String(Number(addDays(bangkokToday(), 0).slice(0, 4)) + 543))
  })
})
