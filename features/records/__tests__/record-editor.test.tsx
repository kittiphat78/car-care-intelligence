import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appError } from '@/lib/errors'
import { ToastProvider } from '@/components/ui/Toast'

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/add', useSearchParams: () => new URLSearchParams() }))

const api = vi.hoisted(() => ({ createIncome: vi.fn(), createExpense: vi.fn(), countVisitsByPlate: vi.fn(), listCustomerNames: vi.fn() }))
vi.mock('../api', () => api)
vi.mock('@/lib/observability', () => ({ reportAppError: vi.fn() }))
const customersApi = vi.hoisted(() => ({ listCustomers: vi.fn(), saveCustomer: vi.fn(), deleteCustomer: vi.fn(), getCustomer: vi.fn() }))
vi.mock('@/features/customers/api', () => customersApi)
const dashboard = vi.hoisted(() => ({ loadTodayDashboard: vi.fn() }))
vi.mock('@/features/dashboard/hooks', () => dashboard)

import { ExpenseEditor, IncomeEditor } from '../components/RecordEditor'
import { clearOutbox, outboxItems, restoreDraft } from '../outbox'
import { forgetCustomers } from '@/features/customers/memory'
import { RECORDS, forget } from '@/lib/data-store'
import { bangkokToday } from '@/lib/time/bangkok'
import { plateCore, plateKey } from '@/features/customers/logic'
import type { Customer } from '@/features/customers/types'

const tent: Customer = {
  id: 'tent',
  name: 'ทดสอบ เต็นท์ A',
  note: null,
  created_at: '2026-10-20T03:00:00Z',
  created_by_email: null,
  updated_at: null,
  updated_by_email: null,
  customer_phones: [],
  customer_vehicles: [
    { id: 'v', plate: 'กข 1234', plate_key: plateKey('กข 1234'), plate_core: plateCore('กข 1234'), car_type: null, brand: null, model: null, color: null, note: null, position: 0 },
  ],
}

// The day belongs to the page around both forms (AddScreen)
function Page({ kind }: { kind: 'income' | 'expense' }) {
  const [day, setDay] = useState(bangkokToday())
  const form = { userId: 'user-1', email: 'owner@example.com', day, onDay: setDay }
  return <ToastProvider>{kind === 'income' ? <IncomeEditor {...form} nextNumber={9} /> : <ExpenseEditor {...form} />}</ToastProvider>
}

const renderIncome = () => render(<Page kind="income" />)

const renderExpense = () => render(<Page kind="expense" />)

function fillIncome() {
  fireEvent.change(screen.getByLabelText(/ป้ายทะเบียน/), { target: { value: 'กข 1234' } })
  fireEvent.click(screen.getByRole('radio', { name: 'รถเก๋ง' }))
  fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '150' } })
}

const press = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}

beforeEach(() => {
  router.push.mockReset()
  dashboard.loadTodayDashboard.mockReset().mockResolvedValue(undefined)
  api.createIncome.mockReset().mockResolvedValue({ ok: true, data: undefined })
  api.createExpense.mockReset().mockResolvedValue({ ok: true, data: undefined })
  api.countVisitsByPlate.mockReset().mockResolvedValue({ ok: true, data: 0 })
  api.listCustomerNames.mockReset().mockResolvedValue({ ok: true, data: ['วาโยคาร์เซ็นเตอร์', 'วาโย'] })
  forget(RECORDS)
  sessionStorage.clear()
  localStorage.clear()
  customersApi.listCustomers.mockReset().mockResolvedValue({ ok: true, data: [tent] })
  forgetCustomers()
})

afterEach(() => {
  clearOutbox()
  vi.useRealTimers()
})

describe('IncomeEditor', () => {
  it('does not save an empty form, says what is missing and goes to the first of it (AC-04-2)', async () => {
    renderIncome()
    await press('บันทึก')
    expect(api.createIncome).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('ยังขาด ป้ายทะเบียน, ประเภทรถ, ราคา')
    const plate = screen.getByLabelText(/ป้ายทะเบียน/)
    expect(plate).toHaveFocus()
    expect(plate).toHaveAttribute('aria-invalid', 'true')
    expect(plate).toHaveAccessibleDescription('ใส่ป้ายทะเบียน')
    // What is filled in leaves the list
    fireEvent.change(plate, { target: { value: 'กข 1234' } })
    expect(screen.getByRole('alert')).toHaveTextContent('ยังขาด ประเภทรถ, ราคา')
    await press('บันทึก')
    expect(screen.getByRole('radio', { name: 'รถเก๋ง' })).toHaveFocus()
  })

  it('saves one record and goes to the dashboard with a toast (AC-04-1)', async () => {
    renderIncome()
    fillIncome()
    await press('บันทึก')
    expect(api.createIncome).toHaveBeenCalledOnce()
    const row = api.createIncome.mock.calls[0][0]
    expect(row).toMatchObject({ type: 'wash', plate: 'กข1234', price: 150, payment_status: 'paid', created_by: 'user-1' })
    expect(row).not.toHaveProperty('seq_number')
    expect(router.push).toHaveBeenCalledWith('/')
    expect(screen.getByRole('status')).toHaveTextContent('บันทึก กข 1234 ฿150 แล้ว')
    // The dashboard's data starts loading once the database has the row (ADR-29, ADR-30)
    expect(dashboard.loadTodayDashboard).toHaveBeenCalledOnce()
    expect(dashboard.loadTodayDashboard.mock.invocationCallOrder[0]).toBeGreaterThan(api.createIncome.mock.invocationCallOrder[0])
  })

  it('"บันทึกแล้วทำต่อ" keeps the job settings and focuses the plate (AC-05-1)', async () => {
    renderIncome()
    fireEvent.click(screen.getByRole('radio', { name: /ขัดสี/ }))
    fillIncome()
    await press('บันทึกแล้วทำต่อ')
    expect(router.push).not.toHaveBeenCalled()
    expect(dashboard.loadTodayDashboard).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/ป้ายทะเบียน/)).toHaveValue('')
    expect(screen.getByLabelText(/ป้ายทะเบียน/)).toHaveFocus()
    expect(screen.getByLabelText('ราคา')).toHaveValue('')
    expect(screen.getByRole('radio', { name: /ขัดสี/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'รถเก๋ง' })).toHaveAttribute('aria-checked', 'true')
  })

  it('pressing save again right after sends one request and shows no errors (AC-06-1)', async () => {
    let finish: (v: unknown) => void = () => {}
    api.createIncome.mockReturnValue(new Promise((r) => (finish = r)))
    renderIncome()
    fillIncome()
    fireEvent.click(screen.getByRole('button', { name: 'บันทึกแล้วทำต่อ' }))
    fireEvent.click(screen.getByRole('button', { name: 'บันทึกแล้วทำต่อ' }))
    fireEvent.click(screen.getByRole('button', { name: 'บันทึกแล้วทำต่อ' }))
    await act(async () => finish({ ok: true, data: undefined }))
    expect(api.createIncome).toHaveBeenCalledOnce()
    // The emptied form is not checked again: nothing is said to be missing
    expect(screen.queryByText(/ยังขาด/)).toBeNull()
  })

  it('a second car typed right after is saved, however fast (CUJ-5)', async () => {
    renderIncome()
    fillIncome()
    await press('บันทึกแล้วทำต่อ')
    fireEvent.change(screen.getByLabelText(/ป้ายทะเบียน/), { target: { value: 'กข 5678' } })
    fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '200' } })
    await press('บันทึกแล้วทำต่อ')
    expect(api.createIncome.mock.calls.map((c) => c[0].plate)).toEqual(['กข1234', 'กข5678'])
  })

  it('moves on at once and says when the database has it (ADR-30)', async () => {
    let finish: (v: unknown) => void = () => {}
    api.createIncome.mockReturnValue(new Promise((r) => (finish = r)))
    renderIncome()
    fillIncome()
    await press('บันทึก')
    // Gone to the dashboard before the database answered; the row is on its way
    expect(router.push).toHaveBeenCalledWith('/')
    expect(outboxItems().map((i) => [i.table === 'records' ? i.row.plate : i.row.title, i.status])).toEqual([['กข1234', 'sending']])
    expect(screen.queryByText(/บันทึก กข 1234 ฿150 แล้ว/)).toBeNull()
    await act(async () => finish({ ok: true, data: undefined }))
    expect(outboxItems()[0].status).toBe('sent')
    expect(screen.getByRole('status')).toHaveTextContent('บันทึก กข 1234 ฿150 แล้ว')
  })

  it('a network failure keeps the row as "ยังไม่ส่ง" and sends it again with the same request id (AC-35-1)', async () => {
    api.createIncome.mockResolvedValueOnce({ ok: false, error: appError('NETWORK') })
    renderIncome()
    fillIncome()
    await press('บันทึก')
    expect(outboxItems()[0].status).toBe('unsent')
    const toast = screen.getByRole('alert')
    expect(toast).toHaveTextContent('ส่ง กข 1234 ไม่ได้ ไม่มีสัญญาณ')

    await act(async () => {
      fireEvent.click(within(toast).getByRole('button', { name: 'ส่งอีกครั้ง' }))
    })
    const [first, second] = api.createIncome.mock.calls.map((c) => c[0].client_request_id)
    expect(second).toBe(first)
    expect(outboxItems()[0].status).toBe('sent')
    expect(screen.queryByText(/ไม่มีสัญญาณ/)).toBeNull()
  })

  it('a row the database refuses leaves the lists and "กลับไปแก้" fills the form again', async () => {
    api.createIncome.mockResolvedValueOnce({ ok: false, error: appError('VALIDATION') })
    const { unmount } = renderIncome()
    fillIncome()
    await press('บันทึก')
    expect(outboxItems()).toEqual([])
    const toast = screen.getByRole('alert')
    expect(toast).toHaveTextContent('บันทึก กข 1234 ไม่สำเร็จ')
    fireEvent.click(within(toast).getByRole('button', { name: 'กลับไปแก้' }))
    expect(router.push).toHaveBeenLastCalledWith('/add')
    unmount()
    // /add opens again with what was typed
    renderIncome()
    await act(async () => {})
    expect(screen.getByLabelText(/ป้ายทะเบียน/)).toHaveValue('กข 1234')
    expect(screen.getByText('กู้ข้อมูลที่กรอกค้างไว้แล้ว')).toBeInTheDocument()
  })

  it('fills a refused expense back into the expense form only', async () => {
    restoreDraft('expenses', { form: { amount: '90', title: 'ค่าน้ำ', note: '' }, day: '2026-10-14' })
    renderIncome()
    await act(async () => {})
    expect(screen.getByLabelText(/ป้ายทะเบียน/)).toHaveValue('')
  })

  it('warns before saving an unpaid job without a name', async () => {
    renderIncome()
    fillIncome()
    fireEvent.click(screen.getByRole('radio', { name: 'ค้างชำระ' }))
    await press('บันทึก')
    const dialog = screen.getByRole('alertdialog', { name: 'ยังไม่ได้ใส่ชื่อลูกค้า' })
    expect(within(dialog).getByRole('button', { name: 'ใส่ชื่อ' })).toHaveFocus()
    expect(api.createIncome).not.toHaveBeenCalled()

    await press('บันทึกเลย')
    expect(api.createIncome).toHaveBeenCalledOnce()
    expect(api.createIncome.mock.calls[0][0]).toMatchObject({ payment_status: 'unpaid', customer_name: '' })
  })

  it('saves "1500.00" as ฿1,500 and refuses satang instead of joining the digits (QA DEF-01)', async () => {
    renderIncome()
    fillIncome()
    const price = screen.getByLabelText('ราคา')
    // While typing the box shows exactly what was typed, point included
    fireEvent.focus(price)
    fireEvent.change(price, { target: { value: '250.50' } })
    expect(price).toHaveValue('250.50')
    fireEvent.blur(price)
    await press('บันทึก')
    expect(api.createIncome).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('ต้องแก้ ราคา')
    expect(price).toHaveAccessibleDescription('ใส่เป็นบาทเต็ม ไม่มีสตางค์')

    fireEvent.change(price, { target: { value: '1500.00' } })
    await press('บันทึก')
    expect(api.createIncome).toHaveBeenCalledOnce()
    expect(api.createIncome.mock.calls[0][0]).toMatchObject({ price: 1500 })
  })

  it('asks before saving ฿0 or an unusually high price; "แก้ราคา" goes back to the price (QA DEF-05)', async () => {
    renderIncome()
    fillIncome()
    const price = screen.getByLabelText('ราคา')
    fireEvent.change(price, { target: { value: '150000' } })
    await press('บันทึก')
    const dialog = screen.getByRole('alertdialog', { name: 'ยืนยันราคา ฿150,000 ใช่ไหม' })
    expect(dialog).toHaveTextContent('เกิน ฿20,000')
    expect(api.createIncome).not.toHaveBeenCalled()
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'แก้ราคา' }))
      await new Promise((r) => requestAnimationFrame(r))
    })
    expect(price).toHaveFocus()

    fireEvent.change(price, { target: { value: '0' } })
    await press('บันทึก')
    expect(screen.getByRole('alertdialog', { name: 'ยืนยันราคา ฿0 ใช่ไหม' })).toBeInTheDocument()
    await press('บันทึก ฿0')
    expect(api.createIncome).toHaveBeenCalledOnce()
    expect(api.createIncome.mock.calls[0][0]).toMatchObject({ price: 0 })
  })

  it('asks about a missing name first, then about the price', async () => {
    renderIncome()
    fillIncome()
    fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '25050' } })
    fireEvent.click(screen.getByRole('radio', { name: 'ค้างชำระ' }))
    await press('บันทึก')
    await press('บันทึกเลย')
    expect(api.createIncome).not.toHaveBeenCalled()
    await press('บันทึก ฿25,050')
    expect(api.createIncome).toHaveBeenCalledOnce()
  })

  it('offers the prices of a wash by car type (owner, 2026-12-28)', () => {
    renderIncome()
    expect(screen.queryByRole('group', { name: 'ราคาด่วน' })).toBeNull()
    const prices = () => within(screen.getByRole('group', { name: 'ราคาด่วน' })).getAllByRole('button').map((b) => b.firstChild?.textContent)
    fireEvent.click(screen.getByRole('radio', { name: 'รถเก๋ง' }))
    expect(prices()).toEqual(['200', '240'])
    fireEvent.click(screen.getByRole('radio', { name: 'SUV / MPV' }))
    expect(prices()).toEqual(['260', '300', '340'])
    fireEvent.click(screen.getByRole('button', { name: '300 บาท' }))
    expect(screen.getByLabelText('ราคา')).toHaveValue('300')
    expect(screen.getByRole('button', { name: '300 บาท' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('offers the last prices used for every other job (QA SUG-01)', async () => {
    renderIncome()
    fireEvent.click(screen.getByRole('radio', { name: 'ขัดสี' }))
    fillIncome()
    await press('บันทึกแล้วทำต่อ')
    expect(api.createIncome).toHaveBeenCalledOnce()
    // Job and car type are kept by "บันทึกแล้วทำต่อ"; the price is empty again
    const picks = screen.getByRole('group', { name: 'ราคาด่วน' })
    fireEvent.click(within(picks).getByRole('button', { name: '150 บาท' }))
    expect(screen.getByLabelText('ราคา')).toHaveValue('150')
    expect(within(picks).getByRole('button', { name: '150 บาท' })).toHaveAttribute('aria-pressed', 'true')
    // Another car type has its own prices
    fireEvent.click(screen.getByRole('radio', { name: 'SUV / MPV' }))
    expect(screen.queryByRole('group', { name: 'ราคาด่วน' })).not.toBeInTheDocument()
  })

  it('takes a brand of the list only, typed or picked, and never drops another one in silence', async () => {
    renderIncome()
    fillIncome()
    const brand = screen.getByRole('combobox', { name: 'ยี่ห้อ' })
    // Part of one name is enough
    fireEvent.change(brand, { target: { value: 'hon' } })
    fireEvent.blur(brand)
    expect(brand).toHaveValue('HONDA')
    // Not in the list: it says so, and stops the save
    fireEvent.change(brand, { target: { value: 'ยี่ห้ออื่น' } })
    expect(screen.getByRole('status')).toHaveTextContent('ไม่มียี่ห้อนี้ในรายการ')
    fireEvent.blur(brand)
    expect(brand).toHaveAccessibleDescription('ไม่มียี่ห้อนี้ในรายการ')
    await press('บันทึก')
    expect(screen.getByRole('alert')).toHaveTextContent('ต้องแก้ ยี่ห้อ')
    expect(brand).toHaveFocus()
    expect(api.createIncome).not.toHaveBeenCalled()
    // Picked with the keyboard
    fireEvent.change(brand, { target: { value: '' } })
    fireEvent.keyDown(brand, { key: 'ArrowDown' })
    fireEvent.keyDown(brand, { key: 'Enter' })
    expect(brand).toHaveValue('TOYOTA')
    await press('บันทึก')
    expect(api.createIncome.mock.calls[0][0].services).toEqual(['รถเก๋ง', 'TOYOTA', ''])
  })

  it('saves the plate without spaces or dashes, so search and the visit count find it (QA DEF-04)', async () => {
    renderIncome()
    fillIncome()
    fireEvent.change(screen.getByLabelText(/ป้ายทะเบียน/), { target: { value: 'กล-61 66' } })
    await press('บันทึก')
    expect(api.createIncome.mock.calls[0][0]).toMatchObject({ plate: 'กล6166' })
  })

  it('suggests names already on records and points a short name to the one in use (QA DEF-02)', async () => {
    renderIncome()
    const field = screen.getByRole('combobox', { name: 'ลูกค้า' })
    // Asked for only once someone goes to the box
    expect(api.listCustomerNames).not.toHaveBeenCalled()
    fireEvent.focus(field)
    fireEvent.click(field)
    expect(await screen.findByRole('option', { name: 'วาโยคาร์เซ็นเตอร์' })).toBeInTheDocument()
    fireEvent.change(field, { target: { value: 'วาโย' } })
    await press('ใช้ชื่อ วาโยคาร์เซ็นเตอร์')
    expect(field).toHaveValue('วาโยคาร์เซ็นเตอร์')
    expect(screen.queryByRole('button', { name: /^ใช้ชื่อ/ })).not.toBeInTheDocument()
  })

  it('keeps a draft through a reload and can clear it (AC-12-1)', async () => {
    const first = renderIncome()
    fillIncome()
    first.unmount()

    renderIncome()
    expect(await screen.findByText('กู้ข้อมูลที่กรอกค้างไว้แล้ว')).toBeInTheDocument()
    expect(screen.getByLabelText(/ป้ายทะเบียน/)).toHaveValue('กข 1234')
    fireEvent.click(screen.getByRole('button', { name: 'ล้างฟอร์ม' }))
    expect(screen.getByLabelText(/ป้ายทะเบียน/)).toHaveValue('')
  })

  it('a saved record leaves no draft behind (AC-12-2)', async () => {
    renderIncome()
    fillIncome()
    await press('บันทึก')
    await waitFor(() => expect(Object.keys(sessionStorage).filter((k) => k.startsWith('car-care-draft:'))).toEqual([]))
    // …and remembers it so the dashboard can highlight the new row
    expect(sessionStorage.getItem('car-care-last-saved')).toBe(api.createIncome.mock.calls[0][0].client_request_id)
  })

  it('shows a regular customer after the plate lookup (AC-08-1)', async () => {
    vi.useFakeTimers()
    api.countVisitsByPlate.mockResolvedValue({ ok: true, data: 2 })
    renderIncome()
    fireEvent.change(screen.getByLabelText(/ป้ายทะเบียน/), { target: { value: 'กข 1234' } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700)
    })
    expect(screen.getByText('ลูกค้าประจำ ครั้งที่ 3')).toBeInTheDocument()
    expect(api.countVisitsByPlate).toHaveBeenCalledWith('กข1234')
  })

  it('says which car of the day it is, then that the plate never came; a failed lookup says neither', async () => {
    vi.useFakeTimers()
    renderIncome()
    const plate = screen.getByLabelText(/ป้ายทะเบียน/)
    expect(screen.getByText('คันที่ 9 ของวัน')).toBeInTheDocument()
    fireEvent.change(plate, { target: { value: 'กข 1234' } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700)
    })
    expect(screen.getByText('ยังไม่เคยมา')).toBeInTheDocument()
    expect(screen.queryByText('คันที่ 9 ของวัน')).toBeNull()
    api.countVisitsByPlate.mockResolvedValue({ ok: false, error: appError('NETWORK') })
    fireEvent.change(plate, { target: { value: 'กข 1235' } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700)
    })
    expect(screen.queryByText(/ยังไม่เคยมา/)).toBeNull()
  })

  it('Enter in a field moves to the next field and never saves (interaction-specifications §2)', async () => {
    renderIncome()
    fillIncome()
    const price = screen.getByLabelText('ราคา')
    price.focus()
    await act(async () => {
      fireEvent.keyDown(price, { key: 'Enter' })
    })
    expect(api.createIncome).not.toHaveBeenCalled()
    // Past the quick prices, to the next field
    expect(screen.getByRole('radio', { name: 'ชำระแล้ว' })).toHaveFocus()
  })

  it('a car can be recorded without leaving the keyboard: 1-6, ↓ and Ctrl+Enter', async () => {
    renderIncome()
    const plate = screen.getByLabelText(/ป้ายทะเบียน/)
    plate.focus()
    fireEvent.change(plate, { target: { value: 'กข 1234' } })
    fireEvent.keyDown(plate, { key: 'Enter' })
    expect(screen.getByRole('radio', { name: 'ล้างรถ' })).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: '2' })
    expect(screen.getByRole('radio', { name: 'SUV / MPV' })).toHaveAttribute('aria-checked', 'true')
    const price = screen.getByLabelText('ราคา')
    expect(price).toHaveFocus()
    fireEvent.keyDown(price, { key: 'ArrowDown' })
    fireEvent.keyDown(price, { key: 'ArrowDown' })
    expect(price).toHaveValue('300')
    fireEvent.keyDown(price, { key: 'ArrowUp' })
    expect(price).toHaveValue('260')
    await act(async () => {
      fireEvent.keyDown(price, { key: 'Enter', ctrlKey: true })
    })
    expect(api.createIncome).toHaveBeenCalledOnce()
    expect(api.createIncome.mock.calls[0][0]).toMatchObject({ plate: 'กข1234', price: 260 })
    // Ready for the next car
    expect(plate).toHaveFocus()
    expect(plate).toHaveValue('')
  })

  it('cannot save while offline and says why', () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderIncome()
    expect(screen.getByRole('button', { name: 'รอเชื่อมต่อ' })).toBeDisabled()
    expect(screen.getByText('รอเชื่อมต่อแล้วกดบันทึกอีกครั้ง')).toBeInTheDocument()
    onLine.mockRestore()
  })
})

describe('text typed before the page is ready (D-08)', () => {
  /** The server's HTML, typed into, then taken over by React: what a slow phone does */
  async function typeThenHydrate(ui: React.ReactElement, typed: Array<[string | RegExp, string]>) {
    const { renderToString } = await import('react-dom/server')
    const container = document.createElement('div')
    container.innerHTML = renderToString(ui)
    document.body.appendChild(container)
    for (const [label, value] of typed) (within(container).getByLabelText(label) as HTMLInputElement).value = value
    render(ui, { container, hydrate: true })
  }

  const income = <Page kind="income" />

  it('stays in the form after the next tap and is saved', async () => {
    await typeThenHydrate(income, [
      [/ป้ายทะเบียน/, 'กข 1234'],
      ['ราคา', '1,200'],
    ])
    // Any tap makes React draw the fields again: this is what used to clear them
    fireEvent.click(screen.getByRole('radio', { name: 'รถเก๋ง' }))
    expect(screen.getByLabelText(/ป้ายทะเบียน/)).toHaveValue('กข 1234')
    expect(screen.getByLabelText('ราคา')).toHaveValue('1,200')
    await press('บันทึก')
    expect(api.createIncome.mock.calls[0][0]).toMatchObject({ plate: 'กข1234', price: 1200 })
  })

  it('wins over an older draft, which still fills the other fields', async () => {
    sessionStorage.setItem('car-care-draft:user-1:income', JSON.stringify({ plate: 'กข 1', note: 'จากร่างเดิม' }))
    await typeThenHydrate(income, [[/ป้ายทะเบียน/, 'ขค 2']])
    expect(await screen.findByText('กู้ข้อมูลที่กรอกค้างไว้แล้ว')).toBeInTheDocument()
    expect(screen.getByLabelText(/ป้ายทะเบียน/)).toHaveValue('ขค 2')
    expect(screen.getByLabelText(/หมายเหตุ/)).toHaveValue('จากร่างเดิม')
  })

  it('works for an expense too', async () => {
    await typeThenHydrate(<Page kind="expense" />, [[/จำนวนเงินที่จ่าย/, '300']])
    fireEvent.click(screen.getByRole('radio', { name: 'ค่าน้ำยา' }))
    await press('บันทึก')
    expect(api.createExpense.mock.calls[0][0]).toMatchObject({ title: 'ค่าน้ำยา', amount: 300 })
  })
})

describe('ExpenseEditor', () => {
  it('saves a shortcut expense (AC-10-1)', async () => {
    renderExpense()
    fireEvent.change(screen.getByLabelText(/จำนวนเงินที่จ่าย/), { target: { value: '300' } })
    fireEvent.click(screen.getByRole('radio', { name: 'ค่าน้ำยา' }))
    expect(screen.getByLabelText(/จ่ายค่าอะไร/)).toHaveValue('ค่าน้ำยา')
    await press('บันทึก')
    expect(api.createExpense).toHaveBeenCalledOnce()
    expect(api.createExpense.mock.calls[0][0]).toMatchObject({ title: 'ค่าน้ำยา', amount: 300 })
    expect(router.push).toHaveBeenCalledWith('/')
  })

  it('refuses an empty amount (AC-10-2)', async () => {
    renderExpense()
    fireEvent.click(screen.getByRole('radio', { name: 'ค่าไฟ' }))
    await press('บันทึก')
    expect(api.createExpense).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('ยังขาด จำนวนเงินที่จ่าย')
  })
})

describe('IncomeEditor and the customer directory (Phase 3)', () => {
  it('names the customer of a known plate once typing pauses, and fills nothing by itself (US-11)', async () => {
    renderIncome()
    fireEvent.change(screen.getByLabelText(/ป้ายทะเบียน/), { target: { value: 'กข-1234' } })
    expect(screen.queryByText(/ใช้ชื่อ/)).toBeNull()
    const use = await screen.findByRole('button', { name: 'ใช้ชื่อ ทดสอบ เต็นท์ A' }, { timeout: 3000 })
    expect(screen.getByRole('combobox', { name: 'ลูกค้า' })).toHaveValue('')
    fireEvent.click(use)
    expect(screen.getByRole('combobox', { name: 'ลูกค้า' })).toHaveValue('ทดสอบ เต็นท์ A')
    expect(screen.queryByRole('button', { name: /ใช้ชื่อ/ })).toBeNull()
  })

  it('offers "เพิ่มเป็นลูกค้าใหม่" after "บันทึกแล้วทำต่อ" for a name and plate the directory does not know (US-13)', async () => {
    customersApi.listCustomers.mockResolvedValue({ ok: true, data: [] })
    const pushState = vi.spyOn(window.history, 'pushState')
    renderIncome()
    fillIncome()
    fireEvent.change(screen.getByRole('combobox', { name: 'ลูกค้า' }), { target: { value: 'ทดสอบ คุณใหม่' } })
    await waitFor(() => expect(customersApi.listCustomers).toHaveBeenCalled())
    await press('บันทึกแล้วทำต่อ')
    const toast = screen.getByRole('status')
    await act(async () => {
      fireEvent.click(within(toast).getByRole('button', { name: 'เพิ่มเป็นลูกค้าใหม่' }))
    })
    expect(pushState).toHaveBeenCalledWith(null, '', '/add?customer=new')
    pushState.mockRestore()
  })

  it('does not offer it for a customer already in the directory', async () => {
    renderIncome()
    fireEvent.change(screen.getByLabelText(/ป้ายทะเบียน/), { target: { value: 'กข 1234' } })
    fireEvent.click(screen.getByRole('radio', { name: 'รถเก๋ง' }))
    fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '150' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'ลูกค้า' }), { target: { value: 'ใครก็ได้' } })
    await waitFor(() => expect(customersApi.listCustomers).toHaveBeenCalled())
    await press('บันทึกแล้วทำต่อ')
    expect(within(screen.getByRole('status')).queryByRole('button', { name: 'เพิ่มเป็นลูกค้าใหม่' })).toBeNull()
  })
})
