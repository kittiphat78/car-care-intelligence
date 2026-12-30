import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appError } from '@/lib/errors'
import { ToastProvider } from '@/components/ui/Toast'

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn(), search: '', pathname: '/customers' }))
vi.mock('next/navigation', () => ({
  useRouter: () => nav,
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}))
const api = vi.hoisted(() => ({ listCustomers: vi.fn(), getCustomer: vi.fn(), saveCustomer: vi.fn(), deleteCustomer: vi.fn(), getCustomerHistory: vi.fn() }))
vi.mock('../api', () => api)
vi.mock('@/features/records/api', () => ({ countVisitsByPlate: vi.fn(), listCustomerNames: vi.fn().mockResolvedValue({ ok: true, data: [] }) }))
vi.mock('@/lib/observability', () => ({ reportAppError: vi.fn() }))

import { plateCore, plateKey } from '../logic'
import { forgetCustomers } from '../memory'
import { customerDraftKey } from '../hooks'
import type { Customer, CustomerPhone, CustomerVehicle } from '../types'
import { CallLink, CopyNumberButton } from '../components/CallButton'
import { CustomerFormDialog, type CustomerFormDialogProps } from '../components/CustomerFormDialog'
import { CustomersScreen } from '../components/CustomersScreen'
import { CustomerDetailScreen } from '../components/CustomerDetailScreen'

// Test data follows the spec: names "ทดสอบ …", numbers 080-000-000x

const phone = (id: string, number: string, extra: Partial<CustomerPhone> = {}): CustomerPhone => ({ id, number, label: null, is_primary: false, position: 0, ...extra })
const vehicle = (id: string, plate: string, position = 0): CustomerVehicle => ({
  id,
  plate,
  plate_key: plateKey(plate),
  plate_core: plateCore(plate),
  car_type: null,
  brand: null,
  model: null,
  color: null,
  note: null,
  position,
})
const customer = (id: string, name: string, phones: CustomerPhone[], vehicles: CustomerVehicle[], extra: Partial<Customer> = {}): Customer => ({
  id,
  name,
  note: null,
  created_at: '2026-10-20T03:00:00Z',
  created_by_email: 'owner@example.com',
  updated_at: null,
  updated_by_email: null,
  customer_phones: phones,
  customer_vehicles: vehicles,
  ...extra,
})

const A = customer(
  'a',
  'ทดสอบ เต็นท์ A',
  [phone('p1', '0800000001', { is_primary: true, label: 'เจ้าของ' }), phone('p2', '0800000002', { position: 1, label: 'เซลส์' })],
  [{ ...vehicle('v1', '1กข 1234'), car_type: 'pickup', brand: 'toyota', model: 'Hilux Revo' }, vehicle('v2', '2ขค 5678', 1), vehicle('v3', '3คง 9', 2)],
)
const B = customer('b', 'ทดสอบ คุณบี', [phone('p3', '0800000003', { is_primary: true })], [vehicle('v4', '4จฉ 1111'), vehicle('v5', '7777', 1)])

const noHistory = { visits: 0, lastVisit: null, total: 0, unpaidTotal: 0, unpaidCount: 0, digitsOnly: 0, recent: [] }
const job = (id: string, plate: string, price: number, payment_status: 'paid' | 'unpaid', created_at: string) =>
  ({ id, plate, price, payment_status, created_at, type: 'wash', services: ['', '', ''], customer_name: 'ทดสอบ เต็นท์ A', job_status: 'done', seq_number: null }) as never

const textbox = (name: string | RegExp) => screen.getByRole('textbox', { name })
const type = (name: string | RegExp, value: string) => fireEvent.change(textbox(name), { target: { value } })
const press = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}

beforeEach(() => {
  for (const fn of [nav.push, nav.replace, nav.back]) fn.mockReset()
  nav.search = ''
  nav.pathname = '/customers'
  // The address the page reads for writes that come later (liveUrlWith)
  window.history.replaceState(null, '', '/customers')
  api.listCustomers.mockReset().mockResolvedValue({ ok: true, data: [A, B] })
  api.saveCustomer.mockReset().mockResolvedValue({ ok: true, data: { id: 'new-id', updated_at: null } })
  api.deleteCustomer.mockReset().mockResolvedValue({ ok: true, data: undefined })
  api.getCustomerHistory.mockReset().mockResolvedValue({ ok: true, data: noHistory })
  sessionStorage.clear()
  localStorage.clear()
  forgetCustomers()
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ── Call and copy ────────────────────────────────────────────────────────────

describe('CallLink and CopyNumberButton', () => {
  it('says only "โทร" when the number is already shown beside it, and still reads the number (L4)', () => {
    render(<CallLink number="0800000001" who="ทดสอบ เต็นท์ A" short />)
    const link = screen.getByRole('link', { name: 'โทร 080-000-0001 ทดสอบ เต็นท์ A' })
    expect(link).toHaveTextContent(/^โทร$/)
  })

  it('dials the stored number; the name read aloud starts with the visible text (AC-03-1)', () => {
    render(<CallLink number="0800000001" who="ทดสอบ เต็นท์ A" />)
    const link = screen.getByRole('link', { name: 'โทร 080-000-0001 ทดสอบ เต็นท์ A' })
    expect(link).toHaveAttribute('href', 'tel:0800000001')
    expect(link).toHaveTextContent('โทร 080-000-0001')
  })

  it('renders nothing for a number that cannot be dialled', () => {
    const { container } = render(<CallLink number="12345" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('copies the digits and says so; tells the user what to do when the browser refuses (AC-04-1)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(
      <ToastProvider>
        <CopyNumberButton number="0800000001" who="ทดสอบ เต็นท์ A" />
      </ToastProvider>,
    )
    await press('คัดลอกเบอร์ 080-000-0001 ทดสอบ เต็นท์ A')
    expect(writeText).toHaveBeenCalledWith('0800000001')
    expect(screen.getByRole('status')).toHaveTextContent('คัดลอก 080-000-0001 แล้ว')

    writeText.mockRejectedValueOnce(new Error('denied'))
    await press('คัดลอกเบอร์ 080-000-0001 ทดสอบ เต็นท์ A')
    expect(screen.getAllByRole('status').at(-1)).toHaveTextContent('แตะค้างที่เบอร์')
  })
})

// ── Form ─────────────────────────────────────────────────────────────────────

function renderForm(props: Partial<CustomerFormDialogProps> = {}) {
  const handlers = { onSaved: vi.fn(), onClose: vi.fn(), onReload: vi.fn() }
  const view = render(
    <ToastProvider>
      <CustomerFormDialog open customer={null} customers={[A, B]} userId="user-1" {...handlers} {...props} />
    </ToastProvider>,
  )
  return { ...handlers, ...view }
}

describe('CustomerFormDialog', () => {
  it('Enter moves to the next field and never saves (AC-01-4)', () => {
    renderForm()
    const name = textbox(/ชื่อลูกค้า/)
    name.focus()
    fireEvent.keyDown(name, { key: 'Enter' })
    expect(api.saveCustomer).not.toHaveBeenCalled()
    expect(textbox('เบอร์โทร')).toHaveFocus()
  })

  it('does not save without a name or with a wrong number, and lists what to fix (AC-01-2)', async () => {
    renderForm()
    type('เบอร์โทร', '0812')
    await press('บันทึกลูกค้า')
    expect(api.saveCustomer).not.toHaveBeenCalled()
    const summary = screen.getByRole('alert')
    expect(summary).toHaveTextContent('ยังขาด ชื่อลูกค้าหรือเต็นท์')
    expect(summary).toHaveTextContent('ต้องแก้ เบอร์โทร')
    // Each box says it too, and the first one is ready to be typed in
    expect(textbox(/ชื่อลูกค้า/)).toHaveFocus()
    expect(textbox(/ชื่อลูกค้า/)).toHaveAccessibleDescription('ใส่ชื่อลูกค้า')
    expect(textbox(/ชื่อลูกค้า/)).toHaveAttribute('aria-invalid', 'true')
    expect(textbox('เบอร์โทร')).toHaveAccessibleDescription(/เบอร์มือถือต้องมี 10 หลัก/)
  })

  it('saves a customer with 2 numbers and 2 vehicles in one call, once (AC-01-1, AC-01-3)', async () => {
    let finish: (value: unknown) => void = () => {}
    api.saveCustomer.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    const { onSaved } = renderForm()

    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ C')
    type('เบอร์โทร', '080-000-0005')
    await press('เพิ่มอีกเบอร์')
    expect(textbox('เบอร์ 2')).toHaveFocus()
    type('เบอร์ 2', '080 000 0006')
    fireEvent.click(screen.getByRole('radio', { name: 'เบอร์หลัก: เบอร์ 2' }))
    type('ทะเบียนรถ', '5ชซ 2222')
    await press(/^ประเภทรถ ยี่ห้อ รุ่น และสี/)
    fireEvent.click(screen.getByRole('radio', { name: 'รถกระบะ' }))
    fireEvent.change(screen.getByLabelText('ยี่ห้อ'), { target: { value: 'toyota' } })
    type('รุ่น', ' Hilux Revo ')
    // Folded away again, the line says what was filled in
    await press(/^รถกระบะ TOYOTA Hilux Revo/)
    expect(screen.queryByRole('radio', { name: 'รถกระบะ' })).toBeNull()
    await press('เพิ่มอีกคัน')
    expect(textbox('คันที่ 2')).toHaveFocus()
    type('คันที่ 2', '6ญฎ 3333')

    await press('บันทึกลูกค้า')
    // A second press while saving does nothing
    fireEvent.click(screen.getByRole('button', { name: /บันทึก/ }))
    expect(api.saveCustomer).toHaveBeenCalledOnce()
    const [payload, options] = api.saveCustomer.mock.calls[0]
    expect(payload).toEqual({
      name: 'ทดสอบ เต็นท์ C',
      note: null,
      phones: [
        { number: '0800000005', label: null, is_primary: false },
        { number: '0800000006', label: null, is_primary: true },
      ],
      vehicles: [
        { plate: '5ชซ 2222', car_type: 'pickup', brand: 'toyota', model: 'Hilux Revo', color: null, note: null },
        { plate: '6ญฎ 3333', car_type: null, brand: null, model: null, color: null, note: null },
      ],
    })
    expect(options).toEqual({ id: null, expectedUpdatedAt: null, requestId: expect.any(String), moves: [] })

    await act(async () => finish({ ok: true, data: { id: 'new-id', updated_at: null } }))
    expect(onSaved).toHaveBeenCalledWith({ id: 'new-id', updated_at: null }, true)
    expect(screen.getByRole('status')).toHaveTextContent('เพิ่มลูกค้า ทดสอบ เต็นท์ C แล้ว')
    expect(sessionStorage.getItem(customerDraftKey('user-1'))).toBeNull()
  })

  it('retrying after a lost connection sends the same request id (AC-01-3)', async () => {
    api.saveCustomer.mockResolvedValueOnce({ ok: false, error: appError('NETWORK') })
    renderForm()
    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ C')
    await press('บันทึกลูกค้า')
    expect(screen.getByText('บันทึกไม่สำเร็จ ข้อมูลยังอยู่ในฟอร์ม')).toBeInTheDocument()
    await press('บันทึกลูกค้า')
    const [first, second] = api.saveCustomer.mock.calls.map((call) => call[1].requestId)
    expect(second).toBe(first)
  })

  it('a full plate of another customer needs "ย้ายรถมาที่ลูกค้านี้" (AC-08-1, AC-08-2)', async () => {
    renderForm()
    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ C')
    type('ทะเบียนรถ', '4จฉ-1111 ชร.')
    expect(screen.getByText('ทะเบียนนี้อยู่กับ ทดสอบ คุณบี')).toBeInTheDocument()
    await press('บันทึกลูกค้า')
    expect(api.saveCustomer).not.toHaveBeenCalled()

    await press('ย้ายรถมาที่ลูกค้านี้')
    expect(screen.getByText(/จะย้ายรถคันนี้จาก ทดสอบ คุณบี/)).toBeInTheDocument()
    await press('บันทึกลูกค้า')
    expect(api.saveCustomer.mock.calls[0][1].moves).toEqual(['4จฉ1111'])
  })

  it('a digits-only plate or a number another customer has only warns (AC-08-3, AC-09-2)', async () => {
    renderForm()
    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ C')
    type('ทะเบียนรถ', '7777')
    type('เบอร์โทร', '080-000-0001')
    expect(screen.getByText(/ทะเบียน 7777 มีกับ ทดสอบ คุณบี ด้วย/)).toBeInTheDocument()
    expect(screen.getByText(/เบอร์นี้เป็นของ ทดสอบ เต็นท์ A ด้วย/)).toBeInTheDocument()
    await press('บันทึกลูกค้า')
    expect(api.saveCustomer).toHaveBeenCalledOnce()
    expect(api.saveCustomer.mock.calls[0][1].moves).toEqual([])
  })

  it('cannot save offline and says why (AC-01-4)', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderForm()
    expect(screen.getByRole('button', { name: /รอเชื่อมต่อ/ })).toBeDisabled()
    expect(screen.getByText('รอเชื่อมต่อแล้วกดบันทึกอีกครั้ง')).toBeInTheDocument()
  })

  it('keeps what was typed through a reload, and "ล้างฟอร์ม" forgets it (AC-01-5)', () => {
    const first = renderForm()
    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ D')
    first.unmount()

    renderForm()
    expect(textbox(/ชื่อลูกค้า/)).toHaveValue('ทดสอบ เต็นท์ D')
    expect(screen.getByText('กู้ข้อมูลที่กรอกค้างไว้แล้ว')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'ล้างฟอร์ม' }))
    expect(textbox(/ชื่อลูกค้า/)).toHaveValue('')
    expect(sessionStorage.getItem(customerDraftKey('user-1'))).toBeNull()
  })

  it('starts from the search text in the matching field (AC-02-5)', () => {
    const view = renderForm({ start: { query: '081-234' } })
    expect(textbox('เบอร์โทร')).toHaveValue('081234')
    view.unmount()
    sessionStorage.clear()
    renderForm({ start: { query: '1กข' } })
    expect(textbox('ทะเบียนรถ')).toHaveValue('1กข')
  })

  it('asks before throwing away what was typed', async () => {
    const { onClose } = renderForm()
    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ D')
    await press('ยกเลิก')
    const confirm = screen.getByRole('alertdialog', { name: 'ทิ้งข้อมูลที่กรอกใช่ไหม' })
    expect(within(confirm).getByRole('button', { name: 'กลับไปกรอกต่อ' })).toHaveFocus()
    fireEvent.click(within(confirm).getByRole('button', { name: 'ทิ้งข้อมูล' }))
    expect(onClose).toHaveBeenCalled()
    expect(sessionStorage.getItem(customerDraftKey('user-1'))).toBeNull()
  })

  it('edits with the loaded version and is disabled until something changes (AC-06-1)', async () => {
    const { onSaved } = renderForm({ customer: { ...A, updated_at: '2026-10-20T05:00:00Z' } })
    expect(screen.getByRole('heading', { name: 'แก้ไขลูกค้า' })).toBeInTheDocument()
    expect(textbox('เบอร์ 1')).toHaveValue('080-000-0001')
    expect(screen.getAllByRole('textbox', { name: /^คันที่/ })).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'บันทึกลูกค้า' })).toBeDisabled()

    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ A2')
    await press('บันทึกลูกค้า')
    expect(api.saveCustomer.mock.calls[0][1]).toEqual({ id: 'a', expectedUpdatedAt: '2026-10-20T05:00:00Z', requestId: null, moves: [] })
    expect(onSaved).toHaveBeenCalledWith({ id: 'new-id', updated_at: null }, false)
  })

  it('a change from another device is not overwritten (AC-06-2)', async () => {
    api.saveCustomer.mockResolvedValueOnce({ ok: false, error: appError('CONFLICT') })
    const { onReload } = renderForm({ customer: A })
    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ A2')
    await press('บันทึกลูกค้า')
    expect(screen.getByText('ลูกค้านี้ถูกแก้จากเครื่องอื่น')).toBeInTheDocument()
    await press('โหลดข้อมูลล่าสุด')
    expect(onReload).toHaveBeenCalled()
  })

  it('a deleted customer closes the form; a plate taken meanwhile reloads the directory', async () => {
    api.saveCustomer.mockResolvedValueOnce({ ok: false, error: appError('NOT_FOUND') })
    const first = renderForm({ customer: A })
    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ A2')
    await press('บันทึกลูกค้า')
    expect(first.onClose).toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('ไม่พบลูกค้านี้')
    first.unmount()

    api.saveCustomer.mockResolvedValueOnce({ ok: false, error: { ...appError('VALIDATION'), field: 'plate' } })
    const second = renderForm()
    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ C')
    await press('บันทึกลูกค้า')
    expect(second.onReload).toHaveBeenCalled()
    expect(screen.getByText('ทะเบียนนี้เพิ่งถูกเพิ่มให้ลูกค้าคนอื่น')).toBeInTheDocument()
  })
})

// ── List ─────────────────────────────────────────────────────────────────────

async function renderList() {
  render(
    <ToastProvider>
      <CustomersScreen userId="user-1" />
    </ToastProvider>,
  )
  // While searching it says how many were found instead
  await screen.findByText(/^(ทั้งหมด|พบ) \d+ ราย$/)
}

describe('CustomersScreen', () => {
  it('lists customers with a call button and a link to each one', async () => {
    await renderList()
    expect(screen.getByRole('link', { name: /^ทดสอบ เต็นท์ A/ })).toHaveAttribute('href', '/customers/a')
    expect(screen.getByRole('link', { name: 'โทร 080-000-0001 ทดสอบ เต็นท์ A' })).toHaveAttribute('href', 'tel:0800000001')
    // The first two cars as plates, and how many more there are
    const row = screen.getByRole('link', { name: 'ทดสอบ เต็นท์ A' }).closest('li')!
    expect(row).toHaveTextContent('1กข 1234 2ขค 5678 +1 คัน')
    expect(row).toHaveTextContent('080-000-0001')
  })

  it.each([
    ['เต็นท์', null],
    ['0002', 'ตรงกับเบอร์ 080-000-0002'],
    ['000-0002', 'ตรงกับเบอร์ 080-000-0002'],
    ['1 กข', 'ตรงกับทะเบียน 1กข 1234'],
    ['5678', 'ตรงกับทะเบียน 2ขค 5678'],
  ])('finds "%s" and says which field matched (AC-02-1..3)', async (query, match) => {
    await renderList()
    fireEvent.change(screen.getByRole('searchbox', { name: 'ค้นหาชื่อ เบอร์ หรือทะเบียน' }), { target: { value: query } })
    // A name that matches can be seen already
    if (match) expect(screen.getByText(match)).toBeInTheDocument()
    else expect(screen.queryByText(/^ตรงกับ/)).toBeNull()
    expect(screen.getByText('พบ 1 ราย')).toBeInTheDocument()
    expect(screen.queryByText('ทดสอบ คุณบี')).toBeNull()
  })

  it('keeps a search typed before the page the server sent is ready (D-08, ADR-31)', async () => {
    const ui = (
      <ToastProvider>
        <CustomersScreen userId="user-1" initial={{ value: { ok: true, data: [A, B] }, takenAt: Date.now() }} />
      </ToastProvider>
    )
    // The server's HTML with the list, typed into, then taken over by React (a slow phone)
    const { renderToString } = await import('react-dom/server')
    const container = document.createElement('div')
    container.innerHTML = renderToString(ui)
    document.body.appendChild(container)
    ;(within(container).getByRole('searchbox') as HTMLInputElement).value = '5678'
    await act(async () => {
      render(ui, { container, hydrate: true })
    })
    expect(screen.getByRole('searchbox')).toHaveValue('5678')
    expect(screen.getByText('ตรงกับทะเบียน 2ขค 5678')).toBeInTheDocument()
  })

  it('writes the search to the URL without a server request (AC-02-4)', async () => {
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderList()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '0002' } })
    await waitFor(() => expect(replaceState).toHaveBeenCalledWith(null, '', '/customers?q=0002'))
    expect(nav.push).not.toHaveBeenCalled()
    expect(nav.replace).not.toHaveBeenCalled()
  })

  it('opening a customer right after typing writes the search at once and never later (AC-02-4)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const replaceState = vi.spyOn(window.history, 'replaceState')
    await renderList()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'เต็นท์' } })
    fireEvent.click(screen.getByRole('link', { name: /^ทดสอบ เต็นท์ A/ }))
    expect(replaceState).toHaveBeenCalledWith(null, '', '/customers?q=%E0%B9%80%E0%B8%95%E0%B9%87%E0%B8%99%E0%B8%97%E0%B9%8C')
    replaceState.mockClear()
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    // A late change would cancel the navigation that is under way
    expect(replaceState).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('tapping "add" right after typing keeps the form open when the search is written later (Safari)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await renderList()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ทดสอบ ใหม่' } })
    fireEvent.click(screen.getByRole('button', { name: 'เพิ่มเป็นลูกค้าใหม่' }))
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    // Before, the late write used the address of the last render and dropped ?new=
    expect(new URLSearchParams(window.location.search).get('new')).toBe('search')
    vi.useRealTimers()
  })

  it('offers to add the customer that was not found, with the search filled in (AC-02-5)', async () => {
    const pushState = vi.spyOn(window.history, 'pushState')
    nav.search = 'q=0812'
    await renderList()
    expect(screen.getByText('ไม่พบ “0812”')).toBeInTheDocument()
    await press('เพิ่มเป็นลูกค้าใหม่')
    expect(pushState).toHaveBeenCalledWith(null, '', '/customers?q=0812&new=search')
  })

  it('opens the form from the URL and goes to the new customer after saving', async () => {
    nav.search = 'q=0812&new=search'
    await renderList()
    // The dialog opens once the directory has loaded
    expect(await screen.findByRole('heading', { name: 'เพิ่มลูกค้า' })).toBeInTheDocument()
    expect(textbox('เบอร์โทร')).toHaveValue('0812')
    type('เบอร์โทร', '080-000-0007')
    type(/ชื่อลูกค้า/, 'ทดสอบ เต็นท์ E')
    await press('บันทึกลูกค้า')
    expect(nav.replace).toHaveBeenCalledWith('/customers/new-id')
  })

  it('an empty directory invites the first customer, and a search in it still offers to add', async () => {
    api.listCustomers.mockResolvedValue({ ok: true, data: [] })
    render(
      <ToastProvider>
        <CustomersScreen userId="user-1" />
      </ToastProvider>,
    )
    expect(await screen.findByText('ยังไม่มีลูกค้า')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ทดสอบ เต็นท์ F' } })
    expect(screen.getByText('ไม่พบ “ทดสอบ เต็นท์ F”')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'เพิ่มเป็นลูกค้าใหม่' })).toBeInTheDocument()
  })

  it('shows a load failure with a retry instead of an empty list', async () => {
    api.listCustomers.mockResolvedValueOnce({ ok: false, error: appError('SERVER') })
    render(
      <ToastProvider>
        <CustomersScreen userId="user-1" />
      </ToastProvider>,
    )
    expect(await screen.findByText('โหลดรายชื่อลูกค้าไม่สำเร็จ')).toBeInTheDocument()
    await press('ลองอีกครั้ง')
    expect(await screen.findByText('ทั้งหมด 2 ราย')).toBeInTheDocument()
  })
})

// ── From 700px: one customer beside the names ────────────────────────────────

describe('CustomersScreen with room beside the names', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query, addEventListener: () => {}, removeEventListener: () => {} }))
    // Not in jsdom
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(() => vi.unstubAllGlobals())

  const nameButton = (name: string) => screen.getByRole('button', { name })
  const card = (name: string) => screen.getByRole('region', { name })
  const history = (over: object) => ({ ok: true, data: { ...noHistory, ...over } })

  it('shows the first customer at once, and another one when picked, with the address kept', async () => {
    await renderList()
    expect(nameButton('ทดสอบ คุณบี')).toHaveAttribute('aria-pressed', 'true')
    expect(within(card('ทดสอบ คุณบี')).getByText('4จฉ 1111')).toBeInTheDocument()

    await press('ทดสอบ เต็นท์ A')
    expect(new URLSearchParams(window.location.search).get('who')).toBe('a')
    const a = card('ทดสอบ เต็นท์ A')
    expect(screen.queryByRole('region', { name: 'ทดสอบ คุณบี' })).toBeNull()
    // Every number with call and copy, the main one marked, and every car
    expect(within(a).getByRole('link', { name: 'โทร 080-000-0002 ทดสอบ เต็นท์ A' })).toHaveAttribute('href', 'tel:0800000002')
    expect(within(a).getAllByRole('button', { name: /^คัดลอกเบอร์/ })).toHaveLength(2)
    expect(within(a).getAllByText('เบอร์หลัก')).toHaveLength(1)
    const cars = within(a).getByRole('list', { name: 'รถ' })
    expect(within(cars).getAllByRole('listitem').map((li) => li.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['1กข 1234 รถกระบะ TOYOTA Hilux Revo', '2ขค 5678', '3คง 9'])
    expect(a).toHaveTextContent('รถในสมุด3 คัน')
    // No page is opened, and nothing asks the server for one
    expect(nav.push).not.toHaveBeenCalled()
  })

  it('goes through the names with the arrow keys; Enter goes on in the card and Escape back', async () => {
    await renderList()
    nameButton('ทดสอบ คุณบี').focus()
    fireEvent.keyDown(nameButton('ทดสอบ คุณบี'), { key: 'ArrowDown' })
    expect(nameButton('ทดสอบ เต็นท์ A')).toHaveFocus()
    expect(card('ทดสอบ เต็นท์ A')).toBeInTheDocument()
    // At the last name nothing happens
    fireEvent.keyDown(nameButton('ทดสอบ เต็นท์ A'), { key: 'ArrowDown' })
    expect(nameButton('ทดสอบ เต็นท์ A')).toHaveFocus()

    // Enter is a click without a pointer
    fireEvent.click(nameButton('ทดสอบ เต็นท์ A'), { detail: 0 })
    expect(card('ทดสอบ เต็นท์ A')).toHaveFocus()
    fireEvent.keyDown(card('ทดสอบ เต็นท์ A'), { key: 'Escape' })
    expect(nameButton('ทดสอบ เต็นท์ A')).toHaveFocus()
    // And once more
    fireEvent.click(nameButton('ทดสอบ เต็นท์ A'), { detail: 0 })
    expect(card('ทดสอบ เต็นท์ A')).toHaveFocus()
  })

  it('a search shows its best match, with the car it is about first', async () => {
    nav.search = 'who=b'
    await renderList()
    expect(card('ทดสอบ คุณบี')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '5678' } })
    const a = card('ทดสอบ เต็นท์ A')
    expect(within(a).getAllByRole('listitem').filter((li) => li.closest('[aria-label="รถ"]'))[0]).toHaveTextContent('2ขค 5678')
  })

  it('calls the number that was searched for from the list', async () => {
    await renderList()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '0002' } })
    const row = nameButton('ทดสอบ เต็นท์ A').closest('li')!
    expect(within(row).getByRole('link', { name: 'โทร 080-000-0002 ทดสอบ เต็นท์ A' })).toBeInTheDocument()
  })

  it('says how often they came, what they owe and the latest records', async () => {
    nav.search = 'who=a'
    api.getCustomerHistory.mockResolvedValue(
      history({
        visits: 23,
        lastVisit: '2026-10-18T05:00:00Z',
        total: 5200,
        unpaidTotal: 600,
        unpaidCount: 2,
        digitsOnly: 1,
        recent: [{ record: job('r1', '1กข 1234', 300, 'unpaid', '2026-10-18T05:00:00Z'), sure: true }, { record: job('r2', '1234', 300, 'unpaid', '2026-10-10T05:00:00Z'), sure: false }],
      }),
    )
    await renderList()
    const part = screen.getByRole('region', { name: 'ประวัติการมาใช้บริการ' })
    await waitFor(() => expect(part).toHaveTextContent('มาใช้บริการ23 ครั้ง'))
    expect(api.getCustomerHistory).toHaveBeenCalledTimes(1)
    expect(api.getCustomerHistory).toHaveBeenCalledWith('a', 10)
    expect(part).toHaveTextContent(/ล่าสุดอา\. 18 ต\.ค\./)
    expect(part).toHaveTextContent('ยอดรวม฿5,200')
    expect(part).toHaveTextContent('ค้างชำระ 2 คัน฿600')
    expect(part).toHaveTextContent('นับรวม 1 รายการที่ทะเบียนตรงแค่ตัวเลข อาจเป็นรถคันอื่น')
    expect(part).toHaveTextContent('รายการล่าสุด (2 จาก 23)')
    expect(within(part).getByRole('button', { name: /^1234.*ทะเบียนตรงแค่ตัวเลข/ })).toBeInTheDocument()
    fireEvent.click(within(part).getByRole('button', { name: /^1กข 1234/ }))
    expect(new URLSearchParams(window.location.search).get('edit')).toBe('income:r1')
  })

  it('a customer who never came owes nothing, and there is no line that says ฿0 is owed', async () => {
    await renderList()
    const part = screen.getByRole('region', { name: 'ประวัติการมาใช้บริการ' })
    await waitFor(() => expect(part).toHaveTextContent('ล่าสุดยังไม่เคย'))
    expect(part).not.toHaveTextContent('ค้างชำระ')
    expect(part).not.toHaveTextContent('รายการล่าสุด')
  })

  it('a history that failed to load can be asked for again; the rest of the card stays', async () => {
    api.getCustomerHistory.mockResolvedValueOnce({ ok: false, error: appError('SERVER') })
    await renderList()
    expect(await screen.findByText('โหลดประวัติไม่สำเร็จ')).toBeInTheDocument()
    expect(card('ทดสอบ คุณบี')).toHaveTextContent('รถในสมุด2 คัน')
    await press('ลองอีกครั้ง')
    await waitFor(() => expect(card('ทดสอบ คุณบี')).toHaveTextContent('ล่าสุดยังไม่เคย'))
  })

  it('shows nine cars and the rest on demand', async () => {
    const many = customer('m', 'ทดสอบ รถเยอะ', [], Array.from({ length: 12 }, (_, i) => vehicle(`m${i}`, `9ฮฮ ${i + 1}`, i)))
    api.listCustomers.mockResolvedValue({ ok: true, data: [many] })
    await renderList()
    const cars = within(card('ทดสอบ รถเยอะ')).getByRole('list', { name: 'รถ' })
    expect(within(cars).getAllByRole('listitem')).toHaveLength(9)
    await press('ดูอีก 3 คัน')
    expect(within(cars).getAllByRole('listitem')).toHaveLength(12)
    expect(screen.queryByRole('button', { name: /^ดูอีก/ })).toBeNull()
  })

  it('deletes after the question, and goes on with the next customer', async () => {
    nav.search = 'who=a'
    await renderList()
    await press('ลบลูกค้า')
    const confirm = screen.getByRole('alertdialog', { name: 'ลบ ทดสอบ เต็นท์ A ใช่ไหม' })
    await act(async () => {
      fireEvent.click(within(confirm).getByRole('button', { name: 'ลบลูกค้า' }))
    })
    expect(api.deleteCustomer).toHaveBeenCalledWith('a')
    expect(screen.queryByRole('button', { name: 'ทดสอบ เต็นท์ A' })).toBeNull()
    expect(card('ทดสอบ คุณบี')).toBeInTheDocument()
    expect(screen.getByText('ทั้งหมด 1 ราย')).toBeInTheDocument()
    expect(nav.replace).not.toHaveBeenCalled()
  })

  it('a new customer stands beside the names after saving, whatever was searched for', async () => {
    nav.search = 'q=xyz&new=1'
    await renderList()
    const added = customer('new-id', 'ทดสอบ เต็นท์ E', [], [])
    await screen.findByRole('dialog', { name: 'เพิ่มลูกค้า' })
    type(/ชื่อลูกค้า/, added.name)
    api.listCustomers.mockResolvedValue({ ok: true, data: [A, B, added] })
    await press('บันทึกลูกค้า')
    await waitFor(() => expect(card('ทดสอบ เต็นท์ E')).toBeInTheDocument())
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(screen.getByText('ทั้งหมด 3 ราย')).toBeInTheDocument()
    expect(nav.replace).not.toHaveBeenCalled()
  })

  it('the pencil opens the form of the customer shown, and saves a plate nobody touched as it was', async () => {
    const plain = customer('c', 'ทดสอบ เต็นท์ C', [phone('p9', '0800000009', { is_primary: true })], [vehicle('v9', '7กก1234')])
    api.listCustomers.mockResolvedValue({ ok: true, data: [plain] })
    nav.search = 'who=c&edit=customer:c'
    await renderList()
    expect(await screen.findByRole('heading', { name: 'แก้ไขลูกค้า' })).toBeInTheDocument()
    // Shown as it is read on the car
    expect(textbox('ทะเบียนรถ')).toHaveValue('7กก 1234')
    expect(textbox('เบอร์โทร')).toHaveValue('080-000-0009')
    type('หมายเหตุ', 'รับบิลสิ้นเดือน')
    await press('บันทึกลูกค้า')
    const [payload] = api.saveCustomer.mock.calls[0]
    expect(payload.vehicles[0].plate).toBe('7กก1234')
    expect(payload.phones[0].number).toBe('0800000009')
  })
})

// ── Customer page ────────────────────────────────────────────────────────────

async function renderDetail(id = 'a') {
  nav.pathname = `/customers/${id}`
  render(
    <ToastProvider>
      <CustomerDetailScreen id={id} />
    </ToastProvider>,
  )
  await waitFor(() => expect(api.listCustomers).toHaveBeenCalled())
}

describe('CustomerDetailScreen', () => {
  it('"เพิ่มเบอร์" on a customer with no number opens the edit form with the cursor in the phone field', async () => {
    const noPhone = customer('n', 'ทดสอบ ไม่มีเบอร์', [], [vehicle('v9', '9ฮฮ 9999')])
    api.listCustomers.mockResolvedValue({ ok: true, data: [noPhone] })
    const pushState = vi.spyOn(window.history, 'pushState')
    nav.pathname = '/customers/n'
    const view = render(
      <ToastProvider>
        <CustomerDetailScreen id="n" />
      </ToastProvider>,
    )
    expect(await screen.findByText('ยังไม่มีเบอร์')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'เพิ่มเบอร์' }))
    expect(pushState).toHaveBeenCalledWith(null, '', '/customers/n?edit=customer%3An')
    // The URL now has ?edit= (the mocked router sees it on the next render)
    nav.search = 'edit=customer:n'
    view.rerender(
      <ToastProvider>
        <CustomerDetailScreen id="n" />
      </ToastProvider>,
    )
    expect(await screen.findByRole('heading', { name: 'แก้ไขลูกค้า' })).toBeInTheDocument()
    expect(textbox('เบอร์โทร')).toHaveFocus()
    pushState.mockRestore()
  })

  it('shows every number with call and copy, the main one marked, and every vehicle (AC-05-1)', async () => {
    await renderDetail()
    expect(await screen.findByRole('heading', { level: 1, name: 'ทดสอบ เต็นท์ A' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'โทร 080-000-0001 ทดสอบ เต็นท์ A' })).toHaveAttribute('href', 'tel:0800000001')
    expect(screen.getByRole('link', { name: 'โทร 080-000-0002 ทดสอบ เต็นท์ A' })).toHaveAttribute('href', 'tel:0800000002')
    expect(screen.getAllByRole('button', { name: /คัดลอกเบอร์/ })).toHaveLength(2)
    expect(screen.getByText('เบอร์หลัก')).toBeInTheDocument()
    for (const plate of ['1กข 1234', '2ขค 5678', '3คง 9']) expect(screen.getByText(plate)).toBeInTheDocument()
    // The type is said by the picture, and in words to a screen reader
    const cars = screen.getByRole('list', { name: 'รถ' })
    expect(within(cars).getAllByRole('listitem')[0]).toHaveTextContent('1กข 1234 รถกระบะ TOYOTA Hilux Revo')
    expect(screen.getByText('รถ 3 คัน')).toBeInTheDocument()
  })

  it('shows two rows of cars, and all of them with one tap', async () => {
    api.listCustomers.mockResolvedValue({ ok: true, data: [customer('a', 'ทดสอบ เต็นท์ A', [], Array.from({ length: 11 }, (_, i) => vehicle(`v${i}`, `1กข ${i + 1}`, i)))] })
    await renderDetail()
    const cars = await screen.findByRole('list', { name: 'รถ' })
    // Nothing but the plates is known: four in a line
    expect(within(cars).getAllByRole('listitem')).toHaveLength(8)
    expect(screen.getByText('รถ 11 คัน')).toBeInTheDocument()
    await press('ดูอีก 3 คัน')
    // The free bay that fills the last line is only a picture
    expect(within(cars).getAllByRole('listitem')).toHaveLength(11)
    expect(cars).toHaveFocus()
    expect(screen.queryByRole('button', { name: /^ดูอีก/ })).toBeNull()
  })

  it('says when the customer does not exist (AC-05-2)', async () => {
    await renderDetail('missing')
    expect(await screen.findByText('ไม่พบลูกค้านี้')).toBeInTheDocument()
    // The arrow at the top and the button in the message both go back to the list
    const links = screen.getAllByRole('link', { name: 'กลับรายชื่อลูกค้า' })
    expect(links).toHaveLength(2)
    for (const link of links) expect(link).toHaveAttribute('href', '/customers')
  })

  it('deletes after a confirmation that says what goes and what stays (AC-07-1, AC-07-2)', async () => {
    await renderDetail()
    await screen.findByRole('heading', { level: 1 })
    await press('ลบลูกค้า')
    const confirm = screen.getByRole('alertdialog', { name: 'ลบ ทดสอบ เต็นท์ A ใช่ไหม' })
    expect(confirm).toHaveTextContent('เบอร์ 2 เบอร์ และรถ 3 คัน จะถูกลบด้วย')
    expect(confirm).toHaveTextContent('ประวัติการล้างรถไม่ถูกลบ')
    expect(within(confirm).getByRole('button', { name: 'ยกเลิก' })).toHaveFocus()

    await act(async () => {
      fireEvent.click(within(confirm).getByRole('button', { name: 'ลบลูกค้า' }))
    })
    expect(api.deleteCustomer).toHaveBeenCalledWith('a')
    expect(nav.replace).toHaveBeenCalledWith('/customers')
    expect(screen.getByRole('status')).toHaveTextContent('ลบ ทดสอบ เต็นท์ A แล้ว')
  })

  it('opens the edit form from the URL (AC-06-3)', async () => {
    nav.search = 'edit=customer:a'
    await renderDetail()
    expect(await screen.findByRole('heading', { name: 'แก้ไขลูกค้า' })).toBeInTheDocument()
    expect(textbox(/ชื่อลูกค้า/)).toHaveValue('ทดสอบ เต็นท์ A')
  })
})

describe('History on the customer page (US-12)', () => {
  it('shows visits, last visit, totals and the latest jobs; a job opens the edit dialog', async () => {
    api.getCustomerHistory.mockResolvedValue({
      ok: true,
      data: {
        visits: 23,
        lastVisit: '2026-10-18T05:00:00Z',
        total: 5200,
        unpaidTotal: 600,
        unpaidCount: 2,
        digitsOnly: 1,
        recent: [
          { record: job('r1', '1กข 1234', 300, 'unpaid', '2026-10-18T05:00:00Z'), sure: true },
          { record: job('r2', '1234', 300, 'unpaid', '2026-10-10T05:00:00Z'), sure: false },
        ],
      },
    })
    await renderDetail()
    const card = await screen.findByRole('region', { name: 'ประวัติการมาใช้บริการ' })
    await waitFor(() => expect(card).toHaveTextContent('23 ครั้ง'))
    expect(api.getCustomerHistory).toHaveBeenCalledWith('a', 10)
    expect(card).toHaveTextContent(/ล่าสุดอา\. 18 ต\.ค\./)
    expect(card).toHaveTextContent('฿5,200')
    expect(card).toHaveTextContent('ค้างชำระ 2 คัน฿600')
    expect(card).toHaveTextContent('รวม 1 รายการที่ทะเบียนตรงแค่ตัวเลข')
    expect(card).toHaveTextContent('รายการล่าสุด (2 จาก 23)')
    expect(within(card).getByRole('button', { name: /^1234.*ทะเบียนตรงแค่ตัวเลข/ })).toBeInTheDocument()
    const pushState = vi.spyOn(window.history, 'pushState')
    fireEvent.click(within(card).getByRole('button', { name: /^1กข 1234/ }))
    expect(pushState).toHaveBeenCalledWith(null, '', '/customers/a?edit=income%3Ar1')
    pushState.mockRestore()
  })

  it('says when they never came, without a line for what is owed', async () => {
    await renderDetail()
    expect(await screen.findByText('ยังไม่เคย')).toBeInTheDocument()
    expect(screen.queryByText(/ค้างชำระ/)).toBeNull()
    expect(screen.queryByRole('heading', { name: /^รายการล่าสุด/ })).toBeNull()
  })

  it('a failed load can be retried without leaving the page', async () => {
    api.getCustomerHistory.mockResolvedValueOnce({ ok: false, error: appError('SERVER') })
    await renderDetail()
    expect(await screen.findByText('โหลดประวัติไม่สำเร็จ')).toBeInTheDocument()
    await press('ลองอีกครั้ง')
    expect(await screen.findByText('ยังไม่เคย')).toBeInTheDocument()
  })
})
