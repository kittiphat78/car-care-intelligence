import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appError } from '@/lib/errors'
import { ToastProvider } from '@/components/ui/Toast'
import type { Expense, Record as AppRecord } from '@/types'
import { RECORDS, forget } from '@/lib/data-store'

const api = vi.hoisted(() => ({ updateEntry: vi.fn(), deleteEntry: vi.fn(), countVisitsByPlate: vi.fn(), listCustomerNames: vi.fn() }))
vi.mock('../api', () => api)
vi.mock('@/lib/observability', () => ({ reportAppError: vi.fn() }))

import { EditRecordDialog } from '../components/EditRecordDialog'
import { editedCreatedAt, incomeDraftFrom, incomePatch, checkIncomeEdit, type EditTarget } from '../editor'
import { clearOutbox, outboxSnapshot, withOutboxIncome } from '../outbox'

const record: AppRecord = {
  id: 'r1',
  created_at: '2026-10-14T02:40:00.000Z', // 09:40 Bangkok
  updated_at: '2026-10-14T03:00:00.123456+00:00',
  type: 'wash',
  plate: 'กข 1234',
  services: ['รถเก๋ง', 'TOYOTA', 'ล้างดำ'],
  price: 150,
  seq_number: 3,
  payment_status: 'paid',
  job_status: 'done',
  customer_name: '',
  created_by_email: 'owner@example.com',
}

describe('edit-mode rules', () => {
  it('reads car type, brand and note back out of services', () => {
    expect(incomeDraftFrom(record)).toMatchObject({ carType: 'sedan', brand: 'toyota', note: 'ล้างดำ', price: '150' })
  })

  it('sends only what changed', () => {
    const draft = { ...incomeDraftFrom(record), price: '200' }
    const checked = checkIncomeEdit(draft)
    if (!checked.ok) throw new Error('valid')
    expect(incomePatch(record, draft, checked.data, record.created_at)).toEqual({ price: 200 })
  })

  it('keeps an older plate as typed unless the plate was changed (QA DEF-04)', () => {
    const same = { ...incomeDraftFrom(record), note: 'ใหม่' }
    const kept = checkIncomeEdit(same)
    if (!kept.ok) throw new Error('valid')
    expect(incomePatch(record, same, kept.data, record.created_at)).not.toHaveProperty('plate')
    const changed = { ...incomeDraftFrom(record), plate: 'กข-9999' }
    const next = checkIncomeEdit(changed)
    if (!next.ok) throw new Error('valid')
    expect(incomePatch(record, changed, next.data, record.created_at)).toMatchObject({ plate: 'กข9999' })
  })

  it('keeps a car type the catalogue no longer has', () => {
    const legacy = { ...record, services: ['รถสามล้อ', '', 'x'] }
    const draft = { ...incomeDraftFrom(legacy), note: 'y' }
    const checked = checkIncomeEdit(draft)
    if (!checked.ok) throw new Error('valid')
    expect(incomePatch(legacy, draft, checked.data, legacy.created_at)).toEqual({ services: ['รถสามล้อ', '', 'y'] })
  })

  it('keeps created_at untouched unless the date or time changed', () => {
    expect(editedCreatedAt(record.created_at, '2026-10-14', '09:40')).toBe(record.created_at)
    expect(editedCreatedAt(record.created_at, '2026-10-13', '09:40')).toBe('2026-10-13T02:40:00.000Z')
  })
})

function renderDialog(target: EditTarget = { kind: 'income', row: record }) {
  const onClose = vi.fn()
  const onChanged = vi.fn()
  render(
    <ToastProvider>
      <EditRecordDialog target={target} onClose={onClose} onChanged={onChanged} />
    </ToastProvider>,
  )
  return { onClose, onChanged }
}

const openAll = () => press('แก้ไขข้อมูลอื่น')

const press = async (name: string | RegExp, scope: HTMLElement = document.body) => {
  await act(async () => {
    fireEvent.click(within(scope).getByRole('button', { name }))
  })
}

afterEach(() => clearOutbox())

beforeEach(() => {
  api.updateEntry.mockReset().mockResolvedValue({ ok: true, data: undefined })
  api.deleteEntry.mockReset().mockResolvedValue({ ok: true, data: undefined })
  api.countVisitsByPlate.mockReset().mockResolvedValue({ ok: true, data: 0 })
  api.listCustomerNames.mockReset().mockResolvedValue({ ok: true, data: ['วาโยคาร์เซ็นเตอร์', 'วาโย'] })
  forget(RECORDS)
})

describe('EditRecordDialog', () => {
  it('opens with the price, what is saved, and the save button off until something changes', async () => {
    renderDialog()
    const dialog = screen.getByRole('dialog', { name: 'แก้ไขรายรับ กข 1234 รถเก๋ง' })
    expect(within(dialog).getByLabelText('ราคา')).toHaveValue('150')
    expect(within(dialog).getByRole('radio', { name: 'ชำระแล้ว' })).toHaveAttribute('aria-checked', 'true')
    expect(dialog).toHaveTextContent('ยี่ห้อTOYOTA')
    expect(dialog).toHaveTextContent('คันที่3 ของวัน')
    expect(dialog).toHaveTextContent('เพิ่มโดย owner@example.com พ. 14 ต.ค. 09:40 น.')
    expect(within(dialog).getByRole('button', { name: 'บันทึกการแก้ไข' })).toBeDisabled()
    await openAll()
    expect(within(dialog).getByLabelText('ป้ายทะเบียน')).toHaveValue('กข 1234')
    expect(within(dialog).getByLabelText('เวลา')).toHaveValue('09:40')
    expect(within(dialog).getByText('09:40 น.')).toBeInTheDocument()
    expect(within(dialog).getByRole('combobox', { name: 'ยี่ห้อ' })).toHaveValue('TOYOTA')
    expect(within(dialog).getByRole('button', { name: 'บันทึกการแก้ไข' })).toBeDisabled()
  })

  it('says the time on the 24-hour clock in Thai, whatever the box shows (QA DEF-07)', async () => {
    renderDialog()
    await openAll()
    const box = screen.getByLabelText('เวลา')
    expect(box).toHaveAccessibleDescription('09:40 น.')
    fireEvent.change(box, { target: { value: '15:05' } })
    expect(box).toHaveAccessibleDescription('15:05 น.')
  })

  it('changes any of the other fields, and says what the row holds when it opens again', async () => {
    renderDialog()
    await openAll()
    fireEvent.click(screen.getByRole('radio', { name: 'ขัดสี' }))
    fireEvent.click(screen.getByRole('radio', { name: 'รถกระบะ' }))
    fireEvent.change(screen.getByLabelText('วันที่'), { target: { value: '2026-10-13' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'ยี่ห้อ' }), { target: { value: 'honda' } })
    fireEvent.change(screen.getByLabelText('หมายเหตุ'), { target: { value: 'ใหม่' } })
    await press('บันทึกการแก้ไข')
    expect(api.updateEntry).toHaveBeenCalledWith('records', 'r1', { type: 'polish', services: ['รถกระบะ', 'HONDA', 'ใหม่'], created_at: '2026-10-13T02:40:00.000Z' }, record.updated_at)
  })

  it('keeps a brand the list no longer has, and refuses one it never had', async () => {
    renderDialog({ kind: 'income', row: { ...record, services: ['รถเก๋ง', 'PROTON', ''] } })
    await openAll()
    const brand = screen.getByRole('combobox', { name: 'ยี่ห้อ' })
    expect(brand).toHaveValue('PROTON')
    expect(screen.getByRole('button', { name: 'บันทึกการแก้ไข' })).toBeDisabled()
    fireEvent.change(brand, { target: { value: 'ไม่มีจริง' } })
    fireEvent.blur(brand)
    await press('บันทึกการแก้ไข')
    expect(api.updateEntry).not.toHaveBeenCalled()
    expect(screen.getByText('ต้องแก้ ยี่ห้อ')).toBeInTheDocument()
    fireEvent.change(brand, { target: { value: '' } })
    fireEvent.blur(brand)
    expect(brand).toHaveValue('PROTON')
  })

  it('saves only the changed field, guarded by updated_at (ADR-07), closing at once (ADR-30)', async () => {
    let answer!: (value: unknown) => void
    api.updateEntry.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { onClose, onChanged } = renderDialog()
    fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '200' } })
    await press('บันทึกการแก้ไข')
    expect(api.updateEntry).toHaveBeenCalledWith('records', 'r1', { price: 200 }, record.updated_at)
    expect(onClose).toHaveBeenCalled()
    // The lists show the new price with "กำลังส่ง" before the database answers
    expect(withOutboxIncome([record], outboxSnapshot(), () => true).map((r) => [r.price, r.outbox])).toEqual([[200, 'sending']])
    await act(async () => answer({ ok: true, data: undefined }))
    expect(screen.getByRole('status')).toHaveTextContent('บันทึกการแก้ไขแล้ว')
    // Screens reload when the database has it (useReloadWhenSent), not through onChanged
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('shows the other device’s version when it changed the record first, and "แก้อีกครั้ง" brings the edit back', async () => {
    api.updateEntry.mockResolvedValue({ ok: false, error: appError('CONFLICT') })
    const { onChanged } = renderDialog()
    fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '200' } })
    await press('บันทึกการแก้ไข')
    // Undone in the lists, reloaded, and said why
    expect(outboxSnapshot().changes).toEqual([])
    expect(onChanged).toHaveBeenCalled()
    const toast = screen.getByRole('alert')
    expect(toast).toHaveTextContent('มีการแก้ กข 1234 ฿150 จากเครื่องอื่น แสดงค่าล่าสุดแล้ว')
    const pushState = vi.spyOn(window.history, 'pushState')
    fireEvent.click(within(toast).getByRole('button', { name: 'แก้อีกครั้ง' }))
    expect(pushState).toHaveBeenCalledWith(null, '', expect.stringContaining('edit=income%3Ar1'))
    pushState.mockRestore()
  })

  it('opens again with the values that could not be saved', async () => {
    api.updateEntry.mockResolvedValue({ ok: false, error: appError('SERVER') })
    renderDialog()
    fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '200' } })
    await press('บันทึกการแก้ไข')
    expect(screen.getByRole('alert')).toHaveTextContent('แก้ กข 1234 ฿150 ไม่สำเร็จ ค่ากลับเป็นเดิมแล้ว')
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'แก้อีกครั้ง' }))
    // The page opens the dialog again from the URL
    cleanup()
    renderDialog()
    const reopened = screen.getByRole('dialog', { name: /^แก้ไขรายรับ/ })
    expect(within(reopened).getByLabelText('ราคา')).toHaveValue('200')
    expect(within(reopened).getByRole('button', { name: 'บันทึกการแก้ไข' })).toBeEnabled()
  })

  it('does not save an emptied plate (AC-26-2)', async () => {
    renderDialog()
    await openAll()
    fireEvent.change(screen.getByLabelText('ป้ายทะเบียน'), { target: { value: '' } })
    await press('บันทึกการแก้ไข')
    expect(api.updateEntry).not.toHaveBeenCalled()
    expect(screen.getByText('ยังขาด ป้ายทะเบียน')).toBeInTheDocument()
    expect(screen.getByLabelText('ป้ายทะเบียน')).toHaveAccessibleDescription(/ทะเบียน/)
  })

  it('writes nothing when only the space in the plate was changed', async () => {
    const { onClose } = renderDialog()
    await openAll()
    fireEvent.change(screen.getByLabelText('ป้ายทะเบียน'), { target: { value: 'กข1234' } })
    await press('บันทึกการแก้ไข')
    expect(api.updateEntry).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('asks about a price that looks wrong, and saves it only on a yes (QA DEF-05)', async () => {
    renderDialog()
    fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '24000' } })
    await press('บันทึกการแก้ไข')
    const question = screen.getByRole('alertdialog', { name: 'ยืนยันราคา ฿24,000 ใช่ไหม' })
    expect(api.updateEntry).not.toHaveBeenCalled()
    await press('บันทึก ฿24,000', question)
    expect(api.updateEntry).toHaveBeenCalledWith('records', 'r1', { price: 24000 }, record.updated_at)
  })

  it('asks before deleting, with the safe choice focused', async () => {
    const { onChanged } = renderDialog()
    await press('ลบ')
    const question = screen.getByRole('alertdialog', { name: 'ลบ กข 1234 ใช่ไหม' })
    expect(question).toHaveTextContent('ล้างรถ ฿150 วันที่ 14 ต.ค. ลบแล้วเอากลับมาไม่ได้')
    expect(within(question).getByRole('button', { name: 'ยกเลิก' })).toHaveFocus()
    await press('ลบรายการ')
    expect(api.deleteEntry).toHaveBeenCalledWith('records', 'r1')
    expect(screen.getByRole('status')).toHaveTextContent('ลบ กข 1234 ฿150 แล้ว')
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('takes a deleted row out at once and brings it back if the delete fails (ADR-30)', async () => {
    let answer!: (value: unknown) => void
    api.deleteEntry.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { onClose } = renderDialog()
    await press('ลบ')
    await press('ลบรายการ')
    expect(onClose).toHaveBeenCalled()
    expect(withOutboxIncome([record], outboxSnapshot(), () => true)).toEqual([])
    await act(async () => answer({ ok: false, error: appError('NETWORK') }))
    expect(withOutboxIncome([record], outboxSnapshot(), () => true).map((r) => r.id)).toEqual(['r1'])
    const toast = screen.getByRole('alert')
    expect(toast).toHaveTextContent('ลบ กข 1234 ฿150 ไม่สำเร็จ รายการกลับมาแล้ว')
    api.deleteEntry.mockResolvedValue({ ok: true, data: undefined })
    await act(async () => {
      fireEvent.click(within(toast).getByRole('button', { name: 'ลองอีกครั้ง' }))
    })
    expect(api.deleteEntry).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('status')).toHaveTextContent('ลบ กข 1234 ฿150 แล้ว')
  })

  it('offers names in use and points a rare spelling to the main one (QA DEF-02)', async () => {
    renderDialog({ kind: 'income', row: { ...record, customer_name: 'วาโย' } })
    await openAll()
    const hint = await screen.findByRole('button', { name: 'ใช้ชื่อ วาโยคาร์เซ็นเตอร์' })
    await act(async () => {
      fireEvent.click(hint)
    })
    expect(screen.getByRole('combobox', { name: 'ลูกค้า' })).toHaveValue('วาโยคาร์เซ็นเตอร์')
    expect(screen.queryByRole('button', { name: /^ใช้ชื่อ/ })).not.toBeInTheDocument()
  })

  it('asks before throwing away unsaved changes', async () => {
    const { onClose } = renderDialog()
    fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '999' } })
    await press('ปิด')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog', { name: 'ยกเลิกการแก้ไขใช่ไหม' })).toBeInTheDocument()
    await press('ยกเลิกการแก้ไข', screen.getByRole('alertdialog'))
    expect(onClose).toHaveBeenCalled()
  })

  it('asks too when the back button of the phone takes the sheet away, and can bring it back', async () => {
    const onClose = vi.fn()
    const dialogOf = (target: EditTarget | null) => (
      <ToastProvider>
        <EditRecordDialog target={target} onClose={onClose} onChanged={vi.fn()} />
      </ToastProvider>
    )
    const { rerender } = render(dialogOf({ kind: 'income', row: record }))
    // Nothing changed: it just closes
    rerender(dialogOf(null))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    rerender(dialogOf({ kind: 'income', row: record }))
    fireEvent.change(screen.getByLabelText('ราคา'), { target: { value: '999' } })
    rerender(dialogOf(null))
    const pushState = vi.spyOn(window.history, 'pushState')
    await press('กลับไปแก้ไข', screen.getByRole('alertdialog', { name: 'ยกเลิกการแก้ไขใช่ไหม' }))
    expect(pushState).toHaveBeenCalledWith(null, '', expect.stringContaining('edit=income%3Ar1'))
    pushState.mockRestore()
    expect(screen.getByLabelText('ราคา')).toHaveValue('999')

    await press('ยกเลิกการแก้ไข', screen.getByRole('alertdialog'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('edits an expense', async () => {
    const expense: Expense = { id: 'e1', created_at: '2026-10-14T05:00:00.000Z', title: 'ค่าน้ำยา', amount: 300, note: null }
    renderDialog({ kind: 'expense', row: expense })
    expect(screen.getByRole('dialog', { name: /^แก้ไขรายจ่าย ค่าน้ำยา/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('combobox', { name: 'จ่ายค่าอะไร' }))
    fireEvent.click(screen.getByRole('option', { name: 'ค่าไฟ' }))
    await press('บันทึกการแก้ไข')
    expect(api.updateEntry).toHaveBeenCalledWith('expenses', 'e1', { title: 'ค่าไฟ' }, null)
  })
})
