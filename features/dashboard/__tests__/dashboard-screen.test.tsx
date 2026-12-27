import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appError } from '@/lib/errors'
import { ToastProvider } from '@/components/ui/Toast'
import type { Record as AppRecord } from '@/types'

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), search: '' }))
vi.mock('next/navigation', () => ({
  useRouter: () => nav,
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(nav.search),
}))

const channel = { on: () => channel, subscribe: () => channel }
vi.mock('@/lib/supabase', () => ({ supabase: { channel: () => channel, removeChannel: vi.fn() } }))
vi.mock('@/hooks/useWeather', () => ({ useWeather: () => ({ data: null, refetch: vi.fn(), isRefetching: false }) }))
vi.mock('@/lib/observability', () => ({ reportAppError: vi.fn() }))
vi.mock('@/features/records/api', () => ({ getEntry: vi.fn(), updateEntry: vi.fn(), deleteEntry: vi.fn(), countVisitsByPlate: vi.fn(), listCustomerNames: vi.fn().mockResolvedValue({ ok: true, data: [] }) }))

const load = vi.hoisted(() => ({ loadDashboard: vi.fn() }))
vi.mock('../api', () => load)

import { DashboardScreen } from '../components/DashboardScreen'
import { RECENT_MS } from '@/lib/data-store'
import { bangkokToday } from '@/lib/time/bangkok'

const ok = <T,>(data: T) => ({ ok: true as const, data })
const today = { totalIncome: 500, paidIncome: 350, unpaidIncome: 150, expense: 100, washCount: 3, polishCount: 1, yesterdayIncome: 400 }
const row = (id: string, at: string, over: Partial<AppRecord> = {}): AppRecord =>
  ({ id, created_at: at, type: 'wash', plate: `กข ${id}`, services: ['รถเก๋ง', '', ''], price: 150, seq_number: 1, payment_status: 'paid', job_status: 'done', ...over }) as AppRecord

function data(over = {}) {
  return {
    todayRecords: ok([row('1', '2026-10-15T01:00:00Z'), row('2', '2026-10-15T04:00:00Z', { payment_status: 'unpaid', customer_name: 'เต็นท์ A' })]),
    today: ok(today),
    series: ok([]),
    customers: ok([]),
    unpaidRecords: ok([row('2', '2026-10-15T04:00:00Z', { payment_status: 'unpaid', customer_name: 'เต็นท์ A' })]),
    ...over,
  }
}

async function renderScreen() {
  await act(async () => {
    render(
      <ToastProvider>
        <DashboardScreen email="owner@example.com" />
      </ToastProvider>,
    )
  })
}

beforeEach(() => {
  nav.push.mockReset()
  nav.search = ''
  load.loadDashboard.mockReset().mockResolvedValue(data())
  sessionStorage.clear()
})

describe('DashboardScreen', () => {
  // The first render loads the whole dashboard module graph; in a full parallel run with
  // the local Supabase env it took 4.9 s on develop already (limit 5 s), so it gets more time
  it('shows cash today, the debt card and today’s jobs newest first', { timeout: 15_000 }, async () => {
    await renderScreen()
    expect(screen.getByRole('heading', { level: 1, name: 'ภาพรวมวันนี้' })).toBeInTheDocument()
    const hero = screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })
    expect(hero).toHaveTextContent('฿250')
    expect(hero).toHaveTextContent('25%')
    // The debt card (the shortcut below also goes to /debts)
    expect(screen.getByRole('link', { name: /ค้างชำระ.*ดูทั้งหมด/ })).toHaveAttribute('href', '/debts')
    const list = screen.getByRole('region', { name: /รายการวันนี้ \(2\)/ })
    const rows = within(list).getAllByRole('button', { name: /แตะเพื่อแก้ไข/ })
    // The name is the text on screen in the same order, plus a hint (WCAG 2.5.3 Label in Name)
    expect(rows[0]).toHaveAccessibleName(/^กข 2.*ค้างชำระ.*฿150.*แตะเพื่อแก้ไข$/)
  })

  it('adds the glass home parts from the same data: status, shortcuts, periods, today’s jobs (ADR-28)', async () => {
    await renderScreen()
    expect(within(screen.getByRole('list', { name: 'สถานะ' })).getByText('ออนไลน์')).toBeInTheDocument()
    const shortcuts = within(screen.getByRole('navigation', { name: 'ทางลัด' })).getAllByRole('link')
    expect(shortcuts.map((a) => a.getAttribute('href'))).toEqual(['/add', '/history', '/customers', '/debts'])
    const periods = screen.getByRole('region', { name: 'รายรับตามช่วงเวลา' })
    for (const label of ['รายรับวันนี้', 'รายรับสัปดาห์นี้', 'รายรับเดือนนี้']) expect(periods).toHaveTextContent(label)
    expect(screen.getByRole('region', { name: 'งานวันนี้' })).toHaveTextContent('รับเงินแล้ว')
  })

  it('shows the figures the server page loaded, without asking again (ADR-31)', async () => {
    const day = bangkokToday()
    await act(async () => {
      render(
        <ToastProvider>
          <DashboardScreen email="owner@example.com" initial={{ value: { day, data: data() }, takenAt: Date.now() }} />
        </ToastProvider>,
      )
    })
    expect(screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })).toHaveTextContent('฿250')
    expect(load.loadDashboard).not.toHaveBeenCalled()
  })

  it('keeps a place for the debt card while loading, so the cards below do not jump (O-09)', async () => {
    load.loadDashboard.mockReturnValue(new Promise(() => {}))
    await renderScreen()
    expect(screen.getByText('กำลังโหลดยอดค้างชำระ…')).toBeInTheDocument()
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
    expect(screen.queryByText('กำลังโหลดยอดค้างชำระ…')).toBeNull()
    expect(screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })).toHaveTextContent('฿250')
    expect(screen.getByRole('button', { name: /กำลังอัปเดต/ })).toBeInTheDocument()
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

  it('shows an error in the failing card only, never ฿0', async () => {
    load.loadDashboard.mockResolvedValue(data({ today: { ok: false, error: appError('NETWORK') } }))
    await renderScreen()
    const hero = screen.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })
    expect(within(hero).getByRole('alert')).toHaveTextContent('โหลดข้อมูลไม่สำเร็จ')
    expect(hero).not.toHaveTextContent('฿0')
    expect(screen.getByRole('region', { name: /รายการวันนี้/ })).toHaveTextContent('กข 1')
  })

  it('invites the first job on an empty day and says nothing is owed, in the same place (D-09)', async () => {
    load.loadDashboard.mockResolvedValue(data({ todayRecords: ok([]), unpaidRecords: ok([]), today: ok({ ...today, totalIncome: 0, paidIncome: 0 }) }))
    await renderScreen()
    expect(screen.getByText('ยังไม่มีงานวันนี้')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'บันทึกรายการแรก' })).toHaveAttribute('href', '/add')
    const card = screen.getByRole('link', { name: /ค้างชำระ.*ไม่มียอดค้าง.*ดูทั้งหมด/ })
    expect(card).toHaveAttribute('href', '/debts')
    expect(card).not.toHaveTextContent('฿')
  })

  it('highlights the record just saved on /add', async () => {
    load.loadDashboard.mockResolvedValue(data({ todayRecords: ok([row('9', '2026-10-15T05:00:00Z', { client_request_id: 'req-9' })]) }))
    sessionStorage.setItem('car-care-last-saved', 'req-9')
    await renderScreen()
    expect(screen.getByRole('button', { name: /กข 9/ })).toHaveAttribute('data-highlight', 'true')
    expect(sessionStorage.getItem('car-care-last-saved')).toBeNull()
  })
})
