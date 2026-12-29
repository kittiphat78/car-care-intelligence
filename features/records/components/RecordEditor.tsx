'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { CAR_BRANDS, CAR_TYPES } from '@/types'
import { bangkokToday } from '@/lib/time/bangkok'
import { toUserMessage } from '@/lib/errors'
import { useKeepEarlyTyping } from '@/lib/use-early-typing'
import { reportAppError } from '@/lib/observability'
import { cn } from '@/lib/cn'
import { EntryLane, IdleLane } from '@/components/shop/Yard'
import { showPlate } from '@/components/shop/plate-text'
import { Button } from '@/components/ui/Button'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { Combobox } from '@/components/ui/Combobox'
import { Dialog } from '@/components/ui/Dialog'
import { TextInput } from '@/components/ui/TextInput'
import { useToast } from '@/components/ui/Toast'
import { enterMovesToNextField, focusAfter } from '@/components/patterns/form-keys'
import { FormField, describedBy, labelId } from '@/components/patterns/FormField'
import { useOnline } from '@/components/patterns/StatusBar'
import { QUICK_PICK_COUNT, toMoney } from '@/components/patterns/fields'
import { CustomerFormDialog } from '@/features/customers/components/CustomerFormDialog'
import { useCustomerDirectory, usePlateCustomers } from '@/features/customers/hooks'
import { useUrlDialog } from '@/lib/url-state'
import { matchDebtGroup, nameKey, plateKey } from '@/features/customers/logic'
import type { Customer } from '@/features/customers/types'
import { loadTodayDashboard } from '@/features/dashboard/hooks'
import { resend, restoreDraft, send, takeRestoredDraft, type OutboxEntry, type ShownRecord } from '../outbox'
import {
  EMPTY_EXPENSE,
  EMPTY_INCOME,
  EXPENSE_FIELDS,
  EXPENSE_PRESETS,
  HIGH_PRICE,
  INCOME_FIELDS,
  checkExpense,
  checkIncome,
  expenseRow,
  expenseSavedMessage,
  incomeRow,
  incomeSavedMessage,
  isExpenseDirty,
  isIncomeDirty,
  needsNameWarning,
  nextIncome,
  problemLines,
  quickPrices,
  unusualPrice,
  type ExpenseDraft,
  type FieldError,
  type IncomeDraft,
} from '../editor'
import { draftKey, rememberLastSaved, useDraft, useKnownCustomerNames, usePlateVisits, useRecentCustomers, useRecentPrices, useRequestId } from '../hooks'
import { SimilarNames } from './SimilarNames'
import { AddBody, EntryStrip, FormCard } from './add/AddFrame'
import { AmountEntry, CarTypePicker, PlateEntry, PriceEntry } from './add/EntryFields'
import { Key, SaveBar } from './add/SaveBar'

// The two forms of /add. AddScreen draws the title bar around them and holds what both share:
// the day, and the list of that day beside the form.

export interface EditorProps {
  userId: string
  email: string
  /** YYYY-MM-DD, Bangkok day */
  day: string
  onDay: (day: string) => void
  /** The list beside the form */
  aside?: ReactNode
}

export interface IncomeEditorProps extends EditorProps {
  /** Cars of the chosen day, newest first; null until known */
  cars?: readonly ShownRecord[] | null
  /** Which car of the day this one will be; null until known */
  nextNumber?: number | null
}

const errorFor = (errors: FieldError[], id: string) => errors.find((e) => e.id === id)?.message ?? null

/** What the form was when it was sent, to fill it again if the database refuses the row */
interface SentForm<T> {
  form: T
  day: string
}

/** A tap this soon after a send, on the form it left behind, is the same tap again */
const RESUBMIT_GUARD_MS = 800

/**
 * Shared save plumbing (ADR-30): the row goes on its way (outbox.ts) and the form moves on
 * at once; the lists show it with "กำลังส่ง". One request id per payload, a new one after
 * each send. A tap in the moment after a send, on the form exactly as the send left it, is
 * the same tap again and is ignored (AC-06-1): the emptied form would only show "fill in"
 * errors. Anything typed since makes it a new save.
 */
function useSend() {
  const requestId = useRequestId()
  const router = useRouter()
  const toast = useToast()
  const lastSent = useRef(-Infinity)

  const left = useRef<unknown>(null)
  /** The form the send left behind (the value passed to draft.reset) */
  const leaveForm = useCallback(<T,>(form: T): T => {
    left.current = form
    return form
  }, [])
  const repeatTap = useCallback((form: unknown) => form === left.current && performance.now() - lastSent.current < RESUBMIT_GUARD_MS, [])

  const sendRow = useCallback(
    <T,>(entry: OutboxEntry, sent: SentForm<T>, { label, onSent }: { label: string; onSent: () => void }) => {
      lastSent.current = performance.now()
      requestId.clear()
      let unsentToast: number | null = null
      send({
        ...entry,
        draft: sent,
        callbacks: {
          onSent: () => {
            if (unsentToast !== null) toast.dismiss(unsentToast)
            onSent()
          },
          onUnsent: () => {
            unsentToast = toast.error(`ส่ง ${label} ไม่ได้ ไม่มีสัญญาณ`, { action: { label: 'ส่งอีกครั้ง', onClick: () => resend(entry.row.client_request_id) } })
          },
          onRefused: (error) => {
            reportAppError(error)
            if (unsentToast !== null) toast.dismiss(unsentToast)
            toast.error(`บันทึก ${label} ไม่สำเร็จ ${toUserMessage(error)}`, {
              action: {
                label: 'กลับไปแก้',
                onClick: () => {
                  restoreDraft(entry.table, sent)
                  router.push(entry.table === 'records' ? '/add' : '/add?type=expense')
                },
              },
            })
          },
        },
      })
    },
    [requestId, router, toast],
  )

  return { requestId, sendRow, leaveForm, repeatTap }
}

/** A refused row sent back to this form ("กลับไปแก้"), once, after the draft kept in this tab is read */
function useRestoredForm<T>(table: OutboxEntry['table'], restore: (form: T) => void, setDay: (day: string) => void) {
  useEffect(() => {
    const sent = takeRestoredDraft<SentForm<T>>(table)
    if (!sent) return
    restore(sent.form)
    setDay(sent.day)
    // Once on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/**
 * "บันทึก" goes back to the dashboard at once; the row shows there with "กำลังส่ง".
 * `warmDashboard` is called once the database has the row: the dashboard's data starts
 * loading then, and the dashboard joins that request (lib/data-store.ts). Started before,
 * it would be dropped as out of date when the save completes (forget('records:')), and
 * the dashboard would have to ask again (measured: +100-250 ms to see the row).
 */
function useToDashboard() {
  const router = useRouter()
  return useCallback(() => router.push('/'), [router])
}

const warmDashboard = () => void loadTodayDashboard()

/** The first field that cannot be saved, or the chosen part of it when it is a group */
function focusField(id: string | undefined) {
  const el = id && document.getElementById(id)
  if (!el) return
  const target = el.matches('[role="radiogroup"]') ? el.querySelector<HTMLElement>('[tabindex="0"]') : el
  target?.focus()
}

/**
 * Enter takes the choice under the focus and goes on to the next field; it never saves.
 * Ctrl+Enter does (SaveBar).
 */
function onFormKeyDown(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return
  const el = e.target as HTMLElement
  const group = el.closest<HTMLElement>('[role="radiogroup"]')
  if (!group) return enterMovesToNextField(e)
  e.preventDefault()
  if (el.getAttribute('aria-checked') !== 'true') el.click()
  focusAfter(e.currentTarget, group)
}

const baht = (n: number) => `฿${n.toLocaleString('en-US')}`

const submitIntent = (e: FormEvent<HTMLFormElement>) =>
  ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'continue' ? 'continue' : 'save'

// ── Income ───────────────────────────────────────────────────────────────────

/** What is known about the car, under its plate: how often it came, and whose it is */
function PlateNote({ visits, number, names, onUse }: { visits: number | null; number: number | null; names: readonly Customer[]; onUse: (customer: Customer) => void }) {
  return (
    <>
      {/* From 700px the empty bay beside the plate says it */}
      {visits === null && names.length === 0 && number !== null && <span className="md:sr-only">คันที่ {number} ของวัน</span>}
      {/* Always there (hidden while empty), so a screen reader announces what appears in it */}
      <div aria-live="polite" data-enter-skip="" className="flex min-w-0 flex-wrap items-center gap-x-4 empty:hidden">
        {visits !== null && <span>{visits > 0 ? `ลูกค้าประจำ ครั้งที่ ${visits + 1}` : 'ยังไม่เคยมา'}</span>}
        {names.map((c) => (
          <button key={c.id} type="button" onClick={() => onUse(c)} className="focus-ring min-h-12 rounded-md text-left font-semibold wrap-anywhere text-on-wall underline underline-offset-4 md:text-on-floor">
            ใช้ชื่อ {c.name}
          </button>
        ))}
      </div>
    </>
  )
}

const BRAND_NAMES = CAR_BRANDS.map((b) => b.name)
const brandNamed = (text: string) => CAR_BRANDS.find((b) => b.name === text.trim().toUpperCase()) ?? null

export function IncomeEditor({ userId, email, day, onDay, aside, cars = null, nextNumber = null }: IncomeEditorProps) {
  const toDashboard = useToDashboard()
  const toast = useToast()
  const online = useOnline()
  const today = bangkokToday()
  const draft = useDraft<IncomeDraft>(draftKey(userId, 'income'), EMPTY_INCOME, isIncomeDirty)
  const d = draft.value
  const set = <K extends keyof IncomeDraft>(key: K, value: IncomeDraft[K]) => draft.setValue((prev) => ({ ...prev, [key]: value }))

  const recent = useRecentCustomers()
  const recentPrices = useRecentPrices()
  const visits = usePlateVisits(d.plate)
  const { requestId, sendRow, leaveForm, repeatTap } = useSend()
  useRestoredForm<IncomeDraft>('records', draft.restore, onDay)
  const [attempt, setAttempt] = useState(0)
  const [askName, setAskName] = useState<'save' | 'continue' | null>(null)
  const [askPrice, setAskPrice] = useState<{ mode: 'save' | 'continue'; kind: 'zero' | 'high'; price: number } | null>(null)
  /** Names are asked for once someone goes to the name box */
  const [namesWanted, setNamesWanted] = useState(false)
  /** What is being typed in the brand box; null: it shows the chosen brand */
  const [brandText, setBrandText] = useState<string | null>(null)
  const [brandBusy, setBrandBusy] = useState(false)
  const plateRef = useRef<HTMLInputElement>(null)
  const priceRef = useRef<HTMLInputElement>(null)
  const customerRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  useKeepEarlyTyping(formRef, {
    'income-plate': (v) => set('plate', v),
    'income-price': (v) => set('price', toMoney(v)),
    'income-customer': (v) => set('customerName', v),
    'income-brand': (v) => typeBrand(v),
    'income-note': (v) => set('note', v),
  })

  // On a computer the plate is ready to type; on phones that would bring up the keyboard
  useEffect(() => {
    const free = document.activeElement === null || !document.activeElement.matches('input, textarea, select, [contenteditable]')
    if (free && !document.querySelector('dialog[open]') && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) plateRef.current?.focus({ preventScroll: true })
  }, [])

  // ── Brand: typed in the box, but only one of the list can be saved ──
  const brandShown = brandText ?? CAR_BRANDS.find((b) => b.id === d.brand)?.name ?? ''
  const brandUnknown = d.brand === null && brandShown.trim() !== ''

  function typeBrand(text: string) {
    setBrandText(text)
    set('brand', brandNamed(text)?.id ?? null)
  }

  /** Leaving the box: what can only mean one brand is that brand */
  function leaveBrand() {
    setBrandBusy(false)
    if (brandUnknown) {
      const q = brandShown.trim().toUpperCase()
      const matching = CAR_BRANDS.filter((b) => b.name.includes(q))
      if (matching.length !== 1) return
      set('brand', matching[0].id)
    }
    setBrandText(null)
  }

  // Messages appear after the first save attempt and then follow the user's fixes
  const checked = checkIncome(d)
  const brandError: FieldError = { id: 'income-brand', label: 'ยี่ห้อ', message: 'ไม่มียี่ห้อนี้ในรายการ' }
  const allErrors = [...(checked.ok ? [] : checked.errors), ...(brandUnknown ? [brandError] : [])]
  const errors = attempt > 0 ? allErrors : []

  // Customer directory (US-11, US-13): loaded only once a plate is typed or a name is wanted.
  // It suggests, it never fills a field by itself.
  const wantNames = namesWanted || d.paymentStatus === 'unpaid' || d.customerName !== ''
  const directory = useCustomerDirectory({ enabled: plateKey(d.plate).length >= 2 || wantNames })
  const plateCustomers = usePlateCustomers(directory.customers, d.plate)
  // Names used on this device first, then those on records (most used first), then the directory's (QA DEF-02)
  const knownNames = useKnownCustomerNames(wantNames)
  const nameOptions = useMemo(
    () => [...new Set([...recent.names, ...knownNames, ...(directory.customers?.map((c) => c.name) ?? [])])].slice(0, 300),
    [recent.names, knownNames, directory.customers],
  )
  const newCustomer = useUrlDialog('customer')
  const [newCustomerFrom, setNewCustomerFrom] = useState<{ name: string; plates: string[] } | null>(null)

  const prices = quickPrices(d.type, d.carType, recentPrices.forJob(d.type, d.carType))
  const parked = useMemo(
    () => (cars ?? []).slice(0, 4).reverse().map((r) => ({ id: r.client_request_id ?? r.id, plate: r.plate, type: r.services?.[0], due: r.payment_status === 'unpaid' })),
    [cars],
  )

  function clear() {
    draft.reset()
    setBrandText(null)
    setAttempt(0)
  }

  function write(mode: 'save' | 'continue') {
    const result = checkIncome(d)
    if (!result.ok) return
    const payload = incomeRow(result.data, d, { day, userId, email, requestId: '' })
    const row = { ...payload, client_request_id: requestId.idFor({ ...payload, created_at: day }) }

    recent.remember(row.customer_name)
    recentPrices.remember(row.type, d.carType, row.price)
    // A name and plate the directory does not know yet: offer to keep them (US-13)
    const unknown = mode === 'continue' && row.customer_name.trim() !== '' && directory.customers !== null && matchDebtGroup(directory.customers, { name: row.customer_name, plates: [row.plate] }).length === 0
    const from = { name: row.customer_name.trim(), plates: [row.plate] }
    // On its way: the lists show it at once, the toast says when the database has it (ADR-30)
    sendRow({ table: 'records', row }, { form: d, day }, {
      label: showPlate(row.plate),
      onSent: () => {
        if (mode === 'save') warmDashboard()
        toast.success(
          incomeSavedMessage(row),
          unknown
            ? {
                action: {
                  label: 'เพิ่มเป็นลูกค้าใหม่',
                  onClick: () => {
                    setNewCustomerFrom(from)
                    newCustomer.open('new')
                  },
                },
              }
            : undefined,
        )
      },
    })
    setBrandText(null)
    if (mode === 'continue') {
      draft.reset(leaveForm(nextIncome(d)))
      setAttempt(0)
      plateRef.current?.focus()
    } else {
      draft.reset(leaveForm(EMPTY_INCOME))
      setAttempt(0)
      rememberLastSaved(row.client_request_id)
      toDashboard()
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (repeatTap(d)) return
    const mode = submitIntent(e)
    setAttempt((n) => n + 1)
    if (allErrors.length) return focusField(allErrors[0].id)
    proceed(mode)
  }

  /** The questions before a save, one after the other: a missing name, then an unusual price */
  function proceed(mode: 'save' | 'continue', passed: { name?: boolean } = {}) {
    if (!passed.name && needsNameWarning(d)) return setAskName(mode)
    const result = checkIncome(d)
    const kind = result.ok ? unusualPrice(result.data.price) : null
    if (result.ok && kind) return setAskPrice({ mode, kind, price: result.data.price })
    write(mode)
  }

  /** 1-6 on a computer: the car type, and on to the price */
  function onTypeKey(e: KeyboardEvent<HTMLElement>) {
    const type = /^[1-6]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey ? CAR_TYPES[Number(e.key) - 1] : undefined
    if (!type) return
    e.preventDefault()
    set('carType', type.id)
    priceRef.current?.focus()
  }

  const brandWrong = brandUnknown && !brandBusy
  const quickNames = recent.names.slice(0, QUICK_PICK_COUNT)

  return (
    <AddBody>
      <form ref={formRef} method="post" noValidate onSubmit={onSubmit} onKeyDown={onFormKeyDown} className="contents">
        <EntryStrip lane={<EntryLane cars={parked} next={{ type: CAR_TYPES.find((t) => t.id === d.carType)?.name ?? null, plate: d.plate, due: d.paymentStatus === 'unpaid', number: nextNumber }} className="-mt-2 max-md:hidden" />}>
          <PlateEntry
            ref={plateRef}
            id="income-plate"
            value={d.plate}
            onChange={(v) => set('plate', v)}
            error={errorFor(errors, 'income-plate')}
            note={
              <PlateNote
                visits={visits}
                number={nextNumber}
                names={plateCustomers.filter((c) => nameKey(d.customerName) !== nameKey(c.name))}
                onUse={(c) => {
                  set('customerName', c.name)
                  // Pressed with the keyboard: the button is gone now, so stay with the plate
                  if (document.activeElement?.matches(':focus-visible')) plateRef.current?.focus()
                }}
              />
            }
          />
        </EntryStrip>

        <FormCard>
          <div className="grid grid-cols-1 gap-3 px-(--page-gutter) pt-3 pb-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-x-6 md:px-5 md:pt-4 xl:grid-cols-[6.5rem_minmax(0,1.25fr)_minmax(13.5rem,1fr)] xl:gap-x-3 2xl:grid-cols-[8.5rem_minmax(0,1.25fr)_minmax(0,1fr)] pc-short:gap-y-2 pc-short:pt-3 pc-short:pb-2">
            <div className="contents" onKeyDown={onTypeKey}>
              {/* From 1200px the two jobs stand on top of each other beside the cars */}
              <ChoiceGroup
                label="งาน"
                variant="segment"
                value={d.type}
                onChange={(v) => v && set('type', v)}
                options={[
                  { value: 'wash', label: 'ล้างรถ', icon: 'wash' },
                  { value: 'polish', label: 'ขัดสี', icon: 'polish' },
                ]}
                className="md:max-xl:col-span-full lg:max-xl:max-w-90 xl:grid-flow-row xl:auto-rows-fr xl:self-start xl:*:my-0! xl:*:min-h-12! xl:*:justify-start xl:*:border-y-0! xl:*:px-2.5 xl:mouse:*:min-h-10.5!"
              />
              <div className="md:col-span-full xl:col-span-2">
                <CarTypePicker id="income-car-type" value={d.carType} onChange={(v) => set('carType', v)} error={errorFor(errors, 'income-car-type')} />
              </div>
            </div>

            <PriceEntry ref={priceRef} id="income-price" value={d.price} onChange={(v) => set('price', v)} quick={prices} error={errorFor(errors, 'income-price')} className="xl:col-span-2" />

            <FormField id="income-payment" label="จ่าย" asGroup>
              <ChoiceGroup
                labelledBy={labelId('income-payment')}
                variant="segment"
                value={d.paymentStatus}
                onChange={(v) => v && set('paymentStatus', v)}
                options={[
                  { value: 'paid', label: 'ชำระแล้ว' },
                  { value: 'unpaid', label: 'ค้างชำระ', icon: 'clock' },
                ]}
                className="*:whitespace-nowrap"
              />
            </FormField>

            <div className="grid grid-cols-1 gap-3 md:col-span-full md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
              <FormField id="income-customer" label="ลูกค้า" error={errorFor(errors, 'income-customer')} length={{ value: d.customerName.length, max: 50 }}>
                <Combobox
                  ref={customerRef}
                  id="income-customer"
                  options={nameOptions}
                  value={d.customerName}
                  onChange={(v) => set('customerName', v)}
                  onFocus={() => setNamesWanted(true)}
                  maxLength={50}
                  placeholder="ชื่อลูกค้าหรือเต็นท์"
                  invalid={!!errorFor(errors, 'income-customer')}
                  aria-describedby={describedBy('income-customer', { error: errorFor(errors, 'income-customer') })}
                />
                {/* One tap on a phone, where opening the list brings up the keyboard */}
                {quickNames.length > 0 && (
                  <div role="group" aria-label="ลูกค้าล่าสุด" data-enter-skip="" className="mt-1 flex flex-wrap gap-2 md:hidden">
                    {quickNames.map((name) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={d.customerName === name}
                        onClick={() => set('customerName', d.customerName === name ? '' : name)}
                        className={cn(
                          'press focus-ring min-h-12 max-w-full rounded-md border px-3 text-left text-body wrap-anywhere',
                          d.customerName === name ? 'border-primary bg-primary-subtle font-semibold text-link inset-ring inset-ring-primary' : 'border-border-strong bg-surface text-text',
                        )}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
                <SimilarNames value={d.customerName} known={knownNames} onPick={(name) => set('customerName', name)} className="mt-1" />
              </FormField>

              <FormField id="income-brand" label="ยี่ห้อ" error={brandWrong ? brandError.message : null}>
                <Combobox
                  id="income-brand"
                  options={BRAND_NAMES}
                  value={brandShown}
                  onChange={typeBrand}
                  onFocus={() => setBrandBusy(true)}
                  onLeave={leaveBrand}
                  listOnly
                  emptyText={brandError.message}
                  placeholder="ไม่ระบุก็ได้"
                  invalid={brandWrong}
                  aria-describedby={describedBy('income-brand', { error: brandWrong })}
                />
              </FormField>

              <FormField id="income-note" label="หมายเหตุ" error={errorFor(errors, 'income-note')} length={{ value: d.note.length, max: 200 }}>
                <TextInput
                  id="income-note"
                  value={d.note}
                  onChange={(e) => set('note', e.target.value)}
                  maxLength={200}
                  placeholder="ไม่ระบุก็ได้"
                  autoComplete="off"
                  enterKeyHint="done"
                  invalid={!!errorFor(errors, 'income-note')}
                  aria-describedby={describedBy('income-note', { error: errorFor(errors, 'income-note') })}
                />
              </FormField>
            </div>
          </div>

          <SaveBar
            online={online}
            problems={problemLines(errors, INCOME_FIELDS, { ...d, brand: brandShown })}
            restored={draft.restored}
            onClear={clear}
            day={day}
            today={today}
            keys={
              <>
                <span>
                  <Key>Enter</Key> ช่องถัดไป
                </span>
                {/* No room for it on the narrowest computer */}
                <span className="xl:max-2xl:hidden">
                  <Key>↓</Key> เลือกราคา
                </span>
              </>
            }
          />
        </FormCard>

        <Dialog
          open={askName !== null}
          onClose={() => setAskName(null)}
          variant="alert"
          title="ยังไม่ได้ใส่ชื่อลูกค้า"
          description="รายการนี้ค้างชำระ ถ้าไม่ใส่ชื่อจะตามเก็บเงินยาก"
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  const mode = askName ?? 'save'
                  setAskName(null)
                  proceed(mode, { name: true })
                }}
              >
                บันทึกเลย
              </Button>
              <Button
                autoFocus
                onClick={() => {
                  setAskName(null)
                  requestAnimationFrame(() => customerRef.current?.focus())
                }}
              >
                ใส่ชื่อ
              </Button>
            </>
          }
        >
          {null}
        </Dialog>

        <Dialog
          open={askPrice !== null}
          onClose={() => setAskPrice(null)}
          variant="alert"
          title={`ยืนยันราคา ${baht(askPrice?.price ?? 0)} ใช่ไหม`}
          description={
            askPrice?.kind === 'zero'
              ? 'ราคาเป็น ฿0 ถ้าเป็นงานฟรีกดบันทึกได้เลย'
              : `ราคานี้สูงกว่าปกติ (เกิน ${baht(HIGH_PRICE)}) ตรวจว่าไม่ได้พิมพ์เลขศูนย์เกิน`
          }
          footer={
            <>
              <Button
                variant="secondary"
                className="basis-auto! whitespace-nowrap"
                onClick={() => {
                  const mode = askPrice?.mode ?? 'save'
                  setAskPrice(null)
                  write(mode)
                }}
              >
                บันทึก {baht(askPrice?.price ?? 0)}
              </Button>
              <Button
                autoFocus
                onClick={() => {
                  setAskPrice(null)
                  requestAnimationFrame(() => priceRef.current?.focus())
                }}
              >
                แก้ราคา
              </Button>
            </>
          }
        >
          {null}
        </Dialog>
      </form>
      {aside}

      {/* Outside the record form: a form may not hold another form */}
      <CustomerFormDialog
        open={newCustomer.value === 'new' && directory.customers !== null}
        customer={null}
        start={newCustomerFrom ?? undefined}
        customers={directory.customers ?? []}
        userId={userId || null}
        onClose={newCustomer.close}
        onReload={() => void directory.reload()}
        onSaved={() => {
          newCustomer.close()
          void directory.reload()
        }}
      />
    </AddBody>
  )
}

// ── Expense ──────────────────────────────────────────────────────────────────

export function ExpenseEditor({ userId, email, day, onDay, aside }: EditorProps) {
  const toDashboard = useToDashboard()
  const toast = useToast()
  const online = useOnline()
  const today = bangkokToday()
  const draft = useDraft<ExpenseDraft>(draftKey(userId, 'expense'), EMPTY_EXPENSE, isExpenseDirty)
  const d = draft.value
  const set = <K extends keyof ExpenseDraft>(key: K, value: ExpenseDraft[K]) => draft.setValue((prev) => ({ ...prev, [key]: value }))

  const { requestId, sendRow, leaveForm, repeatTap } = useSend()
  useRestoredForm<ExpenseDraft>('expenses', draft.restore, onDay)
  const [attempt, setAttempt] = useState(0)
  const amountRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  useKeepEarlyTyping(formRef, {
    'expense-amount': (v) => set('amount', toMoney(v)),
    'expense-title': (v) => set('title', v),
    'expense-note': (v) => set('note', v),
  })

  const checked = checkExpense(d)
  const errors = attempt > 0 && !checked.ok ? checked.errors : []
  const preset = (EXPENSE_PRESETS as readonly string[]).includes(d.title) ? d.title : null

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (repeatTap(d)) return
    const mode = submitIntent(e)
    setAttempt((n) => n + 1)
    const result = checkExpense(d)
    if (!result.ok) return focusField(result.errors[0]?.id)

    const payload = expenseRow(result.data, { day, userId, email, requestId: '' })
    const row = { ...payload, client_request_id: requestId.idFor({ ...payload, created_at: day }) }
    sendRow({ table: 'expenses', row }, { form: d, day }, {
      label: row.title,
      onSent: () => {
        if (mode === 'save') warmDashboard()
        toast.success(expenseSavedMessage(row))
      },
    })
    draft.reset(leaveForm(EMPTY_EXPENSE))
    setAttempt(0)
    if (mode === 'continue') amountRef.current?.focus()
    else toDashboard()
  }

  return (
    <AddBody>
      <form ref={formRef} method="post" noValidate onSubmit={onSubmit} onKeyDown={onFormKeyDown} className="contents">
        <EntryStrip lane={<IdleLane className="max-md:hidden" />}>
          <AmountEntry ref={amountRef} id="expense-amount" label="จำนวนเงินที่จ่าย" value={d.amount} onChange={(v) => set('amount', v)} error={errorFor(errors, 'expense-amount')} />
        </EntryStrip>

        <FormCard>
          <div className="grid grid-cols-1 gap-3 px-(--page-gutter) pt-3 pb-4 md:px-5 md:pt-4">
            <FormField id="expense-title" label="จ่ายค่าอะไร" error={errorFor(errors, 'expense-title')} length={{ value: d.title.length, max: 100 }}>
              <ChoiceGroup
                label="รายการที่ใช้บ่อย"
                clearable
                tick={false}
                value={preset}
                onChange={(v) => set('title', v ?? '')}
                options={EXPENSE_PRESETS.map((p) => ({ value: p, label: p }))}
                columns={3}
                className="mb-1 md:grid-cols-5"
              />
              <TextInput
                id="expense-title"
                value={d.title}
                onChange={(e) => set('title', e.target.value)}
                maxLength={100}
                placeholder="หรือพิมพ์รายการเอง"
                autoComplete="off"
                enterKeyHint="next"
                invalid={!!errorFor(errors, 'expense-title')}
                aria-describedby={describedBy('expense-title', { error: errorFor(errors, 'expense-title') })}
                aria-required
              />
            </FormField>
            <FormField id="expense-note" label="หมายเหตุ" error={errorFor(errors, 'expense-note')} length={{ value: d.note.length, max: 200 }}>
              <TextInput
                id="expense-note"
                value={d.note}
                onChange={(e) => set('note', e.target.value)}
                maxLength={200}
                placeholder="ไม่ระบุก็ได้"
                autoComplete="off"
                enterKeyHint="done"
                invalid={!!errorFor(errors, 'expense-note')}
                aria-describedby={describedBy('expense-note', { error: errorFor(errors, 'expense-note') })}
              />
            </FormField>
          </div>

          <SaveBar
            online={online}
            problems={problemLines(errors, EXPENSE_FIELDS, d)}
            restored={draft.restored}
            onClear={() => {
              draft.reset()
              setAttempt(0)
            }}
            day={day}
            today={today}
            keys={
              <span>
                <Key>Enter</Key> ช่องถัดไป
              </span>
            }
          />
        </FormCard>
      </form>
      {aside}
    </AddBody>
  )
}
