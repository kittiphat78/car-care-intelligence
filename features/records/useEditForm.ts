'use client'

import { useState } from 'react'
import { CAR_BRANDS, type Expense, type Record as AppRecord } from '@/types'
import { formatBangkok, toBangkokDay } from '@/lib/time/bangkok'
import type { AppError } from '@/lib/errors'
import { reportAppError } from '@/lib/observability'
import { pushUrl } from '@/lib/url-state'
import { showPlate } from '@/components/shop/plate-text'
import { useToast, type ToastApi } from '@/components/ui/Toast'
import { focusField } from '@/components/patterns/form-keys'
import { useOnline } from '@/components/patterns/StatusBar'
import { deleteEntry, updateEntry, type EntryPatch } from './api'
import { useBrandBox } from './components/add/MoreFields'
import type { UnusualPrice } from './components/PriceQuestion'
import {
  EXPENSE_FIELDS,
  INCOME_FIELDS,
  checkExpense,
  checkIncomeEdit,
  editedCreatedAt,
  expenseDraftFrom,
  expensePatch,
  incomeDraftFrom,
  incomePatch,
  problemLines,
  unusualPrice,
  whenOf,
  type EditTarget,
  type ExpenseDraft,
  type FieldError,
  type IncomeDraft,
} from './editor'
import { reopenEdit, sendChange, takeReopenedEdit } from './outbox'

// What changing or deleting a saved row does, for the edit sheet and for the card beside the
// history list. Saving and deleting go on behind (ADR-30): the lists show the change straight
// away, and undo it if the database says no.

/** What the form shows, kept for "แก้อีกครั้ง" when a save fails */
export interface EditValues {
  day: string
  time: string
  income: IncomeDraft | null
  expense: ExpenseDraft | null
}

/** The same boxes may stand in the form of บันทึก behind the sheet, so these have ids of their own */
export const editId = (id: string) => `edit-${id}`
const EDIT_FIELDS = [...INCOME_FIELDS, ...EXPENSE_FIELDS].map((f) => ({ ...f, id: editId(f.id) }))
const PRICE = editId('income-price')

const baht = (n: number) => `฿${n.toLocaleString('en-US')}`

function valuesOf(target: EditTarget): EditValues {
  const when = whenOf(target.row.created_at)
  const income = target.kind === 'income' ? incomeDraftFrom(target.row) : null
  return {
    day: when.date,
    time: when.time,
    // As it is read on the car; a plate that is not changed is saved as it was (incomePatch)
    income: income && { ...income, plate: showPlate(income.plate) },
    expense: target.kind === 'expense' ? expenseDraftFrom(target.row) : null,
  }
}

const same = (a: EditValues, b: EditValues) => JSON.stringify([a.day, a.time, a.income, a.expense]) === JSON.stringify([b.day, b.time, b.income, b.expense])

/** "กข 1234 ฿200", as the messages call the row */
const labelOf = (target: EditTarget) =>
  target.kind === 'income' ? `${showPlate(target.row.plate)} ${baht(target.row.price)}` : `${target.row.title} ${baht(target.row.amount)}`

/** The question before a delete: which row, and what goes with it */
export function deleteQuestion(target: EditTarget) {
  const { row } = target
  const otherYear = toBangkokDay(row.created_at).slice(0, 4) !== toBangkokDay(new Date()).slice(0, 4)
  const day = formatBangkok(row.created_at, { day: 'numeric', month: 'short', year: otherYear ? 'numeric' : undefined })
  return target.kind === 'income'
    ? { title: `ลบ ${showPlate(target.row.plate)} ใช่ไหม`, what: `${target.row.type === 'polish' ? 'ขัดสี' : 'ล้างรถ'} ${baht(target.row.price)} วันที่ ${day}` }
    : { title: `ลบ ${target.row.title} ใช่ไหม`, what: `รายจ่าย ${baht(target.row.amount)} วันที่ ${day}` }
}

/** "ลบ" on its way; a failed delete brings the row back and offers to try again */
function sendDelete(target: EditTarget, toast: ToastApi, onChanged: () => void) {
  const label = labelOf(target)
  const table = target.kind === 'income' ? 'records' : 'expenses'
  const change = target.kind === 'income' ? ({ kind: 'delete', table: 'records', before: target.row } as const) : ({ kind: 'delete', table: 'expenses', before: target.row } as const)
  sendChange(change, () => deleteEntry(table, target.row.id), {
    onSent: () => toast.success(`ลบ ${label} แล้ว`),
    onFailed: (error) => {
      if (error.code === 'NOT_FOUND') {
        toast.info('รายการนี้ถูกลบไปแล้ว')
        onChanged()
        return
      }
      reportAppError(error)
      toast.error(`ลบ ${label} ไม่สำเร็จ รายการกลับมาแล้ว`, { action: { label: 'ลองอีกครั้ง', onClick: () => sendDelete(target, toast, onChanged) } })
    },
  })
}

/** Opens the edit sheet of `target` again, with the values that could not be saved */
function editAgain(target: EditTarget, values: EditValues) {
  reopenEdit(target.row.id, values)
  const params = new URLSearchParams(window.location.search)
  params.set('edit', `${target.kind}:${target.row.id}`)
  pushUrl(`${window.location.pathname}?${params.toString()}`)
}

export interface EditFormOptions {
  /** Saved, deleted, or nothing to save: the sheet closes */
  onDone: () => void
  /** The database holds something else than this screen shows: load it again */
  onChanged: () => void
}

/** Use with a key of the row and its version, so a newer copy starts from fresh values */
export function useEditForm(target: EditTarget, { onDone, onChanged }: EditFormOptions) {
  const toast = useToast()
  const online = useOnline()
  const { row } = target

  // As saved, or what could not be saved a moment ago ("แก้อีกครั้ง")
  const [saved] = useState(() => valuesOf(target))
  const [start] = useState(() => takeReopenedEdit<EditValues>(row.id) ?? saved)
  const [day, setDay] = useState(start.day)
  const [time, setTime] = useState(start.time)
  const [income, setIncome] = useState(start.income)
  const [expense, setExpense] = useState(start.expense)
  /** The other fields too. Brought back with a change in one of them: they are open */
  const [full, setFull] = useState(() => {
    const plain = { ...start, income: start.income && { ...start.income, price: saved.income!.price, paymentStatus: saved.income!.paymentStatus } }
    return !same(plain, saved)
  })
  const [attempt, setAttempt] = useState(0)
  const [asking, setAsking] = useState<'delete' | null>(null)
  /** A new price that looks wrong, asked about before saving (QA DEF-05) */
  const [askPrice, setAskPrice] = useState<UnusualPrice | null>(null)

  const setField = <K extends keyof IncomeDraft>(key: K, value: IncomeDraft[K]) => setIncome((d) => d && { ...d, [key]: value })
  const setExpenseField = <K extends keyof ExpenseDraft>(key: K, value: ExpenseDraft[K]) => setExpense((d) => d && { ...d, [key]: value })

  // A brand the list no longer knows shows as stored, and stays unless another one is chosen
  const storedBrand = target.kind === 'income' ? (target.row.services?.[1] ?? '') : ''
  const brand = useBrandBox(editId('income-brand'), income?.brand ?? null, (id) => setField('brand', id), CAR_BRANDS.some((b) => b.name === storedBrand) ? '' : storedBrand)

  // Compared with the saved values; "บันทึกการแก้ไข" stays off until they differ
  const values: EditValues = { day, time, income, expense }
  const dirty = !same(values, saved) || brand.error !== null

  // Messages appear after the first try and then follow what is typed. The price stands first here
  const checked = income ? checkIncomeEdit(income) : checkExpense(expense!)
  const found: FieldError[] = [...(checked.ok ? [] : checked.errors.map((e) => ({ ...e, id: editId(e.id) }))), ...(brand.error ? [brand.error] : [])]
  const wrong = [...found.filter((e) => e.id === PRICE), ...found.filter((e) => e.id !== PRICE)]
  const errors = attempt > 0 ? wrong : []

  function save(priceConfirmed = false) {
    if (!dirty || !online) return
    setAttempt((n) => n + 1)
    if (!checked.ok || wrong.length) {
      if (wrong.some((e) => e.id !== PRICE)) setFull(true)
      // The other fields may have been closed until now
      requestAnimationFrame(() => focusField(wrong[0]?.id))
      return
    }
    const createdAt = editedCreatedAt(row.created_at, day, time)
    let patch: EntryPatch
    if (income && 'paymentStatus' in checked.data) patch = incomePatch(row as AppRecord, income, checked.data, createdAt)
    else if ('title' in checked.data) patch = expensePatch(row as Expense, checked.data, createdAt)
    else return
    // Only spaces, say: nothing that is worth a write
    if (Object.keys(patch).length === 0) {
      reset()
      return onDone()
    }
    const unusual = !priceConfirmed && patch.price !== undefined ? unusualPrice(patch.price) : null
    if (unusual) return setAskPrice({ kind: unusual, price: patch.price! })

    const label = labelOf(target)
    const table = target.kind === 'income' ? 'records' : 'expenses'
    const change =
      target.kind === 'income'
        ? ({ kind: 'update', table: 'records', before: target.row, after: { ...target.row, ...patch } as AppRecord } as const)
        : ({ kind: 'update', table: 'expenses', before: target.row, after: { ...target.row, ...patch } as Expense } as const)
    sendChange(change, () => updateEntry(table, row.id, patch, row.updated_at ?? null), {
      onSent: () => toast.success('บันทึกการแก้ไขแล้ว'),
      onFailed: (error: AppError) => {
        if (error.code === 'NOT_FOUND') {
          toast.info('รายการนี้ถูกลบไปแล้ว')
          onChanged()
          return
        }
        reportAppError(error)
        const again = { action: { label: 'แก้อีกครั้ง', onClick: () => editAgain(target, values) } }
        if (error.code === 'CONFLICT') {
          // Changed on another device first: show that version
          onChanged()
          toast.error(`มีการแก้ ${label} จากเครื่องอื่น แสดงค่าล่าสุดแล้ว`, again)
        } else toast.error(`แก้ ${label} ไม่สำเร็จ ค่ากลับเป็นเดิมแล้ว`, again)
      },
    })
    onDone()
  }

  function remove() {
    setAsking(null)
    sendDelete(target, toast, onChanged)
    onDone()
  }

  /** Back to what is saved */
  function reset() {
    setDay(saved.day)
    setTime(saved.time)
    setIncome(saved.income)
    setExpense(saved.expense)
    brand.reset()
    setAttempt(0)
  }

  return {
    target,
    online,
    day,
    setDay,
    time,
    setTime,
    income,
    setField,
    expense,
    setExpenseField,
    brand,
    full,
    openAll: () => setFull(true),
    dirty,
    errors,
    problems: problemLines(errors, EDIT_FIELDS, income ? { ...income, brand: brand.shown } : expense!),
    save,
    remove,
    asking,
    setAsking,
    askPrice,
    setAskPrice,
  }
}

export type EditForm = ReturnType<typeof useEditForm>
