'use client'

import { useMemo, type KeyboardEvent, type ReactNode } from 'react'
import { DEFAULT_CUSTOMER_NAME } from '@/types'
import { cn } from '@/lib/cn'
import { bangkokToday, formatBangkok, toBangkokDay } from '@/lib/time/bangkok'
import { Car } from '@/components/shop/Car'
import { Plate } from '@/components/shop/Plate'
import { Button } from '@/components/ui/Button'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { Combobox } from '@/components/ui/Combobox'
import { TextInput } from '@/components/ui/TextInput'
import { ConfirmDialog } from '@/components/patterns/ConfirmDialog'
import { enterMovesOn } from '@/components/patterns/form-keys'
import { FormField, describedBy, labelId } from '@/components/patterns/FormField'
import { QUICK_PICK_COUNT, dayKind, thaiTime } from '@/components/patterns/fields'
import { dayName } from '@/features/dashboard/logic'
import { EXPENSE_PRESETS, type EditTarget } from '../../editor'
import { useKnownCustomerNames, useRecentCustomers } from '../../hooks'
import { deleteQuestion, editId, type EditForm } from '../../useEditForm'
import { CarTypePicker, PriceEntry } from '../add/EntryFields'
import { BrandBox, CustomerBox, NoteBox } from '../add/MoreFields'
import { Key } from '../add/SaveBar'
import { PriceQuestion } from '../PriceQuestion'

// One saved row, to look at and to change: in the sheet that opens over a page, and in the card
// beside the history list. The price and whether it is paid can be changed at once, because
// those are what changes; the rest is read first, and opens for changing with one tap.

const otherYear = (day: string) => day.slice(0, 4) !== bangkokToday().slice(0, 4)
/** "พฤ. 24 ธ.ค. 14:02 น." */
const when = (at: string) => {
  const day = toBangkokDay(at)
  return `${dayName(day, otherYear(day))} ${thaiTime(formatBangkok(at, { hour: '2-digit', minute: '2-digit', hour12: false }))}`
}
const errorOf = (form: EditForm, id: string) => form.errors.find((e) => e.id === id)?.message ?? null
const ID = {
  price: editId('income-price'),
  plate: editId('income-plate'),
  type: editId('income-type'),
  carType: editId('income-car-type'),
  customer: editId('income-customer'),
  note: editId('income-note'),
  amount: editId('expense-amount'),
  title: editId('expense-title'),
  expenseNote: editId('expense-note'),
}

/** Which row this is: the plate and the car, or what was paid for */
export function EditTitle({ target }: { target: EditTarget }) {
  if (target.kind === 'expense')
    return (
      <>
        <span className="sr-only">แก้ไขรายจ่าย</span> <span className="block wrap-anywhere">{target.row.title}</span>{' '}
        <span className="block text-body font-normal text-text-secondary">รายจ่าย {dayName(toBangkokDay(target.row.created_at), otherYear(toBangkokDay(target.row.created_at)))}</span>
      </>
    )
  const type = target.row.services?.[0]
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <span className="sr-only">แก้ไขรายรับ</span> <Plate plate={target.row.plate} size="lg" className="min-w-[min(100%,9rem)]!" />{' '}
      <span className="grid shrink-0 justify-items-center text-caption font-normal whitespace-nowrap text-text-secondary">
        <Car type={type} className="w-17 text-car" />
        {type}
      </span>
    </span>
  )
}

export function EditFields({ form, note }: { form: EditForm; /** Beside the name of the first box */ note?: ReactNode }) {
  const { target, income, expense } = form
  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.repeat) {
      e.preventDefault()
      form.save()
    } else enterMovesOn(e)
  }
  return (
    // A box reached with the keyboard shows its name above it, and stays clear of the buttons
    // under the list
    <div onKeyDown={onKeyDown} className="relative grid grid-cols-1 gap-3 [&_:is(input,button)]:scroll-mt-14 [&_:is(input,button)]:scroll-mb-24">
      {note && <div className="absolute top-0 right-0 text-body">{note}</div>}
      {income && target.kind === 'income' && (
        <>
          <div className="grid grid-cols-1 gap-2">
            <PriceEntry id={ID.price} value={income.price} onChange={(v) => form.setField('price', v)} quick={[]} error={errorOf(form, ID.price)} />
            <ChoiceGroup
              label="จ่าย"
              variant="segment"
              value={income.paymentStatus}
              onChange={(v) => v && form.setField('paymentStatus', v)}
              options={[
                { value: 'paid', label: 'ชำระแล้ว' },
                { value: 'unpaid', label: 'ค้างชำระ', icon: 'clock' },
              ]}
            />
          </div>
          {form.full ? <OtherFields form={form} /> : <Facts form={form} target={target} />}
        </>
      )}
      {expense && (
        <>
          <PriceEntry id={ID.amount} label="จำนวนเงินที่จ่าย" value={expense.amount} onChange={(v) => form.setExpenseField('amount', v)} quick={[]} error={errorOf(form, ID.amount)} />
          <Rest>
            <FormField id={ID.title} label="จ่ายค่าอะไร" error={errorOf(form, ID.title)} length={{ value: expense.title.length, max: 100 }}>
              <Combobox
                id={ID.title}
                options={EXPENSE_PRESETS}
                value={expense.title}
                onChange={(v) => form.setExpenseField('title', v)}
                maxLength={100}
                invalid={!!errorOf(form, ID.title)}
                aria-describedby={describedBy(ID.title, { error: errorOf(form, ID.title) })}
              />
            </FormField>
            <WhenFields form={form} />
            <NoteBox id={ID.expenseNote} value={expense.note} onChange={(v) => form.setExpenseField('note', v)} error={errorOf(form, ID.expenseNote)} />
          </Rest>
        </>
      )}
      <Audit target={target} />
    </div>
  )
}

const REST = editId('rest')
const Rest = ({ children }: { children: ReactNode }) => (
  <div id={REST} tabIndex={-1} className="mt-1 grid grid-cols-1 gap-3 border-t border-border pt-4 outline-none">
    {children}
  </div>
)

/** The other fields as they are saved, one line each */
function Facts({ form, target }: { form: EditForm; target: Extract<EditTarget, { kind: 'income' }> }) {
  const { row } = target
  const [, brand, note] = row.services ?? []
  const facts: Array<[string, string]> = [
    ['งาน', row.type === 'polish' ? 'ขัดสี' : 'ล้างรถ'],
    ['ลูกค้า', row.customer_name || DEFAULT_CUSTOMER_NAME],
    ['ยี่ห้อ', brand || 'ไม่ได้ระบุ'],
    ['วันที่', when(row.created_at)],
    ...(row.seq_number != null ? ([['คันที่', `${row.seq_number} ของวัน`]] as Array<[string, string]>) : []),
    ['หมายเหตุ', note || 'ไม่มี'],
  ]
  return (
    <div>
      <dl className="divide-y divide-border border-b border-border text-body">
        {facts.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-x-4 py-2 pc-short:py-1">
            <dt className="shrink-0 text-text-secondary">{name}</dt>
            <dd className="min-w-0 text-right wrap-anywhere text-text">{value}</dd>
          </div>
        ))}
      </dl>
      <Button
        variant="ghost"
        leadingIcon="pencil"
        className="-ml-3"
        onClick={(e) => {
          // The button goes away, and the focus moves on to the fields: into the first one with
          // the keyboard, but only to where they start after a tap (no keyboard of the phone)
          const byKey = e.currentTarget.matches(':focus-visible')
          form.openAll()
          requestAnimationFrame(() => document.getElementById(byKey ? ID.plate : REST)?.focus({ preventScroll: !byKey }))
        }}
      >
        แก้ไขข้อมูลอื่น
      </Button>
    </div>
  )
}

function OtherFields({ form }: { form: EditForm }) {
  const income = form.income!
  const recent = useRecentCustomers()
  const known = useKnownCustomerNames(true)
  // Names used on this device first, then those on records, most used first (QA DEF-02)
  const names = useMemo(() => [...new Set([...recent.names, ...known])].slice(0, 300), [recent.names, known])
  const plateError = errorOf(form, ID.plate)
  return (
    <Rest>
      <FormField id={ID.plate} label="ป้ายทะเบียน" error={plateError} length={{ value: income.plate.length, max: 20 }}>
        <TextInput
          id={ID.plate}
          value={income.plate}
          onChange={(e) => form.setField('plate', e.target.value)}
          maxLength={20}
          placeholder="กข 1234"
          invalid={!!plateError}
          aria-describedby={describedBy(ID.plate, { error: plateError })}
          aria-required
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          inputClassName="font-semibold placeholder:font-normal"
        />
      </FormField>
      <FormField id={ID.type} label="งาน" asGroup>
        <ChoiceGroup
          labelledBy={labelId(ID.type)}
          variant="segment"
          value={income.type}
          onChange={(v) => v && form.setField('type', v)}
          options={[
            { value: 'wash', label: 'ล้างรถ', icon: 'wash' },
            { value: 'polish', label: 'ขัดสี', icon: 'polish' },
          ]}
        />
      </FormField>
      <FormField id={ID.carType} label="ประเภทรถ" asGroup>
        <CarTypePicker id={ID.carType} value={income.carType} onChange={(v) => form.setField('carType', v)} error={null} narrow />
      </FormField>
      <WhenFields form={form} />
      <CustomerBox
        id={ID.customer}
        value={income.customerName}
        onChange={(v) => form.setField('customerName', v)}
        options={names}
        quick={recent.names.slice(0, QUICK_PICK_COUNT)}
        known={known}
        error={errorOf(form, ID.customer)}
      />
      <BrandBox box={form.brand} />
      <NoteBox id={ID.note} value={income.note} onChange={(v) => form.setField('note', v)} error={errorOf(form, ID.note)} />
    </Rest>
  )
}

/**
 * The browser writes the date and the time in these boxes in its own way ("12/24/2026", "02:02 PM"),
 * so each one says it again as it is read here (QA DEF-07).
 */
function WhenFields({ form }: { form: EditForm }) {
  const { day, time } = form
  return (
    <div className="flex flex-wrap gap-3 *:grow *:basis-36">
      <FormField id="edit-date" label="วันที่" hint={`${dayKind(day) === 'future' ? 'บันทึกล่วงหน้า ' : ''}${dayName(day, true)}`}>
        <TextInput id="edit-date" type="date" value={day} onChange={(e) => e.target.value && form.setDay(e.target.value)} aria-describedby={describedBy('edit-date', { hint: true })} />
      </FormField>
      <FormField id="edit-time" label="เวลา" hint={thaiTime(time)}>
        <TextInput id="edit-time" type="time" step={60} value={time} onChange={(e) => e.target.value && form.setTime(e.target.value)} aria-describedby={describedBy('edit-time', { hint: true })} />
      </FormField>
    </div>
  )
}

/** Who saved it, and who changed it last */
function Audit({ target: { row } }: { target: EditTarget }) {
  const line = (name: string, by: string | undefined, at: string) => (
    <p>
      {name} <span className="wrap-anywhere">{by || 'ไม่ทราบ'}</span> <span className="whitespace-nowrap">{when(at)}</span>
    </p>
  )
  return (
    <div className="text-caption text-text-secondary">
      {line('เพิ่มโดย', row.created_by_email, row.created_at)}
      {row.updated_at && line('แก้ไขล่าสุด', row.updated_by_email, row.updated_at)}
    </div>
  )
}

/** What stops the save, and the two buttons */
export function EditActions({ form, className }: { form: EditForm; className?: string }) {
  const { online, problems } = form
  return (
    <div className={cn('grid grid-cols-1 gap-2', className)}>
      {problems.length > 0 && (
        <div role="alert" className="text-body font-semibold text-danger-text">
          {problems.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="danger-ghost" size="lg" leadingIcon="trash" disabled={!online} onClick={() => form.setAsking('delete')}>
          ลบ
        </Button>
        <Button size="lg" disabled={!form.dirty || !online} aria-keyshortcuts="Control+Enter" onClick={() => form.save()} className="grow mouse:px-2">
          {online ? 'บันทึกการแก้ไข' : 'รอเชื่อมต่อ'}
          {online && (
            <span aria-hidden="true" className="ml-2 hidden whitespace-nowrap mouse:inline">
              <Key>Ctrl Enter</Key>
            </span>
          )}
        </Button>
      </div>
    </div>
  )
}

/** The questions before a delete and before an odd price */
export function EditQuestions({ form }: { form: EditForm }) {
  const question = deleteQuestion(form.target)
  return (
    <>
      <ConfirmDialog
        open={form.asking === 'delete'}
        title={question.title}
        confirmLabel="ลบรายการ"
        confirmVariant="danger"
        confirmDisabled={!form.online}
        onCancel={() => form.setAsking(null)}
        onConfirm={form.remove}
      >
        <p>
          {question.what} <span className="whitespace-nowrap">ลบแล้วเอากลับมาไม่ได้</span>
        </p>
      </ConfirmDialog>
      <PriceQuestion
        ask={form.askPrice}
        onSave={() => {
          form.setAskPrice(null)
          form.save(true)
        }}
        onFix={() => {
          form.setAskPrice(null)
          requestAnimationFrame(() => document.getElementById(ID.price)?.focus())
        }}
      />
    </>
  )
}

/** Before changes that are not saved are thrown away */
export function DiscardQuestion({ open, onKeep, onDiscard }: { open: boolean; onKeep: () => void; onDiscard: () => void }) {
  return (
    <ConfirmDialog
      open={open}
      title="ยกเลิกการแก้ไขใช่ไหม"
      cancelLabel="กลับไปแก้ไข"
      confirmLabel="ยกเลิกการแก้ไข"
      confirmVariant="danger"
      onCancel={onKeep}
      onConfirm={onDiscard}
    >
      <p>สิ่งที่แก้ไว้จะไม่ถูกบันทึก</p>
    </ConfirmDialog>
  )
}
