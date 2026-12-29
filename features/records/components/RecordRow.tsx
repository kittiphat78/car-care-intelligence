'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { formatBangkok } from '@/lib/time/bangkok'
import { Plate } from '@/components/shop/Plate'
import { Icon, Spinner } from '@/components/ui/Icon'
import type { Expense, Record as AppRecord } from '@/types'
import { resend, type OutboxStatus, type ShownExpense, type ShownRecord } from '../outbox'

// One line of a list: the plate, the job and whose car it is, the price and whether it is paid.
// Everything else (car type, brand, note, time, who saved it) is one tap away in the edit
// dialog. The whole line is a <button>. Its accessible name is the text on screen plus a hidden
// hint, so voice control ("แตะ กข 1234") finds it (WCAG 2.5.3 Label in Name).

// The fill of a pressed or a new line runs to the edge of its card: the list says how far that
// is (--row-bleed). It is drawn behind the text, inside the line's own layer.
// Where the details open beside the list, `chosen` says which line they belong to.
// With large text the price no longer fits beside the name and wraps under it, at the right.
const ROW = cn(
  'focus-ring relative isolate flex min-h-16 w-full flex-wrap items-center gap-x-3 gap-y-1 py-2 text-left md:min-h-13 md:py-1',
  'before:absolute before:inset-x-[calc(-1*var(--row-bleed,0px))] before:inset-y-0 before:-z-1 before:transition-colors before:duration-(--duration-slow)',
)
const PLAIN = 'hover:before:bg-surface-2 active:before:bg-surface-2'
const NEW = 'before:bg-primary-subtle'

const baht = (n: number) => `฿${n.toLocaleString('en-US')}`
const dateOf = (at: string) => formatBangkok(at, { day: 'numeric', month: 'short', year: '2-digit' })

/** A row on its way to the database (ADR-30): "กำลังส่ง" while sending, "ยังไม่ส่ง" when the network failed */
export function SendStatus({ status }: { status?: OutboxStatus }) {
  if (status === 'sending')
    return (
      <span className="inline-flex items-center gap-1 text-text-secondary">
        <Spinner size="xs" />
        กำลังส่ง
      </span>
    )
  if (status === 'unsent')
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-danger-text">
        <Icon name="alert" size="sm" />
        ยังไม่ส่ง
      </span>
    )
  return null
}

/** Under the price. A line on its way says so instead; one that failed to send also keeps "ค้างชำระ" */
export function PayStatus({ unpaid, outbox }: { unpaid: boolean; outbox?: OutboxStatus }) {
  if (outbox === 'sending') return <SendStatus status={outbox} />
  return (
    <>
      {unpaid && (
        <span className="inline-flex items-center gap-1 font-semibold text-unpaid">
          <Icon name="clock" size="sm" />
          ค้างชำระ
        </span>
      )}{' '}
      {outbox === 'unsent' ? <SendStatus status={outbox} /> : !unpaid && <span className="text-text-tertiary">ชำระแล้ว</span>}
    </>
  )
}

/** Washing or polishing: told apart by icon and word, never by colour */
export function JobMark({ type }: { type: AppRecord['type'] }) {
  const polish = type === 'polish'
  return (
    <span className="flex items-center gap-1.5 text-text">
      <span aria-hidden="true" className="grid size-5.5 shrink-0 place-items-center rounded-sm bg-wash-subtle text-wash">
        <Icon name={polish ? 'polish' : 'wash'} size="sm" />
      </span>
      {polish ? 'ขัดสี' : 'ล้างรถ'}
    </span>
  )
}

/** Price above, its status below, at the right edge */
function Amount({ children, below }: { children: ReactNode; below?: ReactNode }) {
  return (
    <span className="ml-auto grid shrink-0 grid-cols-1 justify-items-end">
      <span className="text-subheading text-text">{children}</span>{' '}
      {below && <span className="grid grid-cols-1 justify-items-end text-caption">{below}</span>}
    </span>
  )
}

/**
 * A row not in the database yet cannot be edited: a tap on one that failed sends it again,
 * otherwise nothing (the label says it is on its way). The hidden hint says which.
 */
export function pendingTap(status: OutboxStatus | undefined, requestId: string | null | undefined): { onTap: () => void; hint: string } | null {
  if (!status) return null
  if (status === 'unsent') return { onTap: () => resend(requestId ?? undefined), hint: 'แตะเพื่อส่งอีกครั้ง' }
  return { onTap: () => {}, hint: 'แก้ได้เมื่อส่งเสร็จ' }
}

/** What a tap on a car does, for its line and for its picture in the yard */
export function tapIncome(record: ShownRecord, onOpen: (r: AppRecord) => void): void {
  const pending = pendingTap(record.outbox, record.client_request_id)
  if (pending) pending.onTap()
  else onOpen(record)
}

export function tapExpense(expense: ShownExpense, onOpen: (e: Expense) => void): void {
  const pending = pendingTap(expense.outbox, expense.client_request_id)
  if (pending) pending.onTap()
  else onOpen(expense)
}

/** The hidden end of a line's name: what a tap does. `chosen` is given where details open beside the list */
const tapHint = (chosen: boolean | undefined) => (chosen === undefined ? 'แตะเพื่อแก้ไข' : 'แตะเพื่อดูรายละเอียด')

export function IncomeRow({
  record,
  highlight = false,
  showDate = false,
  below,
  chosen,
  onOpen,
}: {
  record: ShownRecord
  /** Saved a moment ago */
  highlight?: boolean
  /** The date instead of the customer (a customer's own history) */
  showDate?: boolean
  /** One more line, e.g. why it is in a customer's history */
  below?: string
  chosen?: boolean
  onOpen: (r: AppRecord) => void
}) {
  const second = showDate ? dateOf(record.created_at) : record.customer_name
  return (
    <button type="button" onClick={() => tapIncome(record, onOpen)} aria-pressed={chosen} data-highlight={highlight || undefined} className={cn(ROW, highlight || chosen ? NEW : PLAIN)}>
      {/* A plate always has the same width, so the lines of a list stand under each other. It is
          never cut: a long one takes two lines */}
      <span className="grid w-26 shrink-0 grid-cols-1 md:w-24">
        <Plate plate={record.plate} />
      </span>{' '}
      <span className="grid min-w-18 flex-1 grid-cols-1 gap-y-0.5 text-body leading-snug">
        <JobMark type={record.type} />{' '}
        {/* The name is never cut either: it is how a job is chased */}
        {second && (
          <span data-who="" className="wrap-anywhere text-text-secondary">
            {second}
          </span>
        )}{' '}
        {below && <span className="text-caption text-text-tertiary">{below}</span>}
      </span>{' '}
      <Amount below={<PayStatus unpaid={record.payment_status === 'unpaid'} outbox={record.outbox} />}>{baht(record.price)}</Amount>{' '}
      <span className="sr-only">{pendingTap(record.outbox, record.client_request_id)?.hint ?? tapHint(chosen)}</span>
    </button>
  )
}

export function ExpenseRow({ expense, chosen, onOpen }: { expense: ShownExpense; chosen?: boolean; onOpen: (e: Expense) => void }) {
  return (
    <button type="button" onClick={() => tapExpense(expense, onOpen)} aria-pressed={chosen} className={cn(ROW, chosen ? NEW : PLAIN)}>
      <span className="grid min-w-[min(100%,7rem)] flex-1 grid-cols-1">
        <span className="text-body-lg wrap-anywhere text-text">{expense.title}</span>{' '}
        {expense.note && <span className="line-clamp-2 text-body leading-snug wrap-anywhere text-text-secondary">{expense.note}</span>}
      </span>{' '}
      <Amount below={expense.outbox && <SendStatus status={expense.outbox} />}>−{baht(expense.amount)}</Amount>{' '}
      <span className="sr-only">รายจ่าย {pendingTap(expense.outbox, expense.client_request_id)?.hint ?? tapHint(chosen)}</span>
    </button>
  )
}
