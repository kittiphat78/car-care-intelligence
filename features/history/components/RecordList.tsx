import { memo, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { formatBaht } from '@/components/ui/CountUp'
import { EmptyState } from '@/components/patterns/EmptyState'
import { Plate } from '@/components/shop/Plate'
import { cn } from '@/lib/cn'
import { formatBangkok } from '@/lib/time/bangkok'
import { useMediaQuery } from '@/lib/use-media-query'
import { ExpenseRow, IncomeRow, JobMark, PayStatus, pendingTap, SendStatus, tapExpense, tapIncome } from '@/features/records/components/RecordRow'
import type { ShownExpense, ShownRecord } from '@/features/records/outbox'
import { DEFAULT_CUSTOMER_NAME, type Expense, type Record as AppRecord } from '@/types'
import { firstRows, inPeriod, jobsOf, ROWS_STEP, type DayGroup, type HistoryFilters } from '../logic'

// The rows of the period, day by day like a bank statement: lines on phones and tablets held
// upright, a table from 1000px. One layout only: rendering both and hiding one doubled the
// work of every row (optimization-log O-04).

/** Details open beside the list instead of over the page */
export const BESIDE = '(min-width: 43.75rem)'
/** In rem like the layout: with large text a notebook gets the lines instead of narrow columns */
const TABLE = '(min-width: 62.5rem)'
/** Room for the time and the car type too. From 1200px the menu takes more of the width, and the
    customer's name needs what is left until 1280 */
const FULL_TABLE = '(min-width: 70rem) and (max-width: 74.99rem), (min-width: 80rem)'

export interface RecordListProps {
  kind: 'income' | 'expense'
  groups: readonly DayGroup<AppRecord>[] | readonly DayGroup<Expense>[]
  /** Id of the row shown beside the list */
  chosen: string | null
  onOpen: (id: string) => void
}

export const RecordList = memo(function RecordList({ kind, groups, chosen, onOpen }: RecordListProps) {
  const beside = useMediaQuery(BESIDE)
  const table = useMediaQuery(TABLE)
  const [limit, setLimit] = useState(ROWS_STEP)
  // A step of whole days at a time (QA DEF-14)
  const { shown, hidden } = firstRows<AppRecord | Expense>(groups, limit)
  return (
    <>
      {table ? (
        <DataTable kind={kind} groups={shown} chosen={chosen} onOpen={onOpen} />
      ) : (
        shown.map((g) => (
          <section key={g.day} aria-label={g.label}>
            <h2 className="sticky top-[env(safe-area-inset-top,0px)] z-10 flex items-baseline gap-3 bg-surface-2 px-(--page-gutter) py-2 text-body text-text md:top-0 md:px-5">
              <DayHead group={g} kind={kind} />
              <span className="ml-auto text-subheading whitespace-nowrap">{total(g, kind)}</span>
            </h2>
            {/* A row reached with the keyboard stops below the day that stays at the top */}
            <ul className="px-(--page-gutter) [--row-bleed:var(--page-gutter)] md:px-5 md:[--row-bleed:20px] [&_button]:scroll-mt-14">
              {g.items.map((row) => (
                <li key={row.id} className="border-t border-border first:border-t-0">
                  {kind === 'income' ? (
                    <IncomeRow record={row as AppRecord} chosen={beside ? row.id === chosen : undefined} onOpen={(r) => onOpen(r.id)} />
                  ) : (
                    <ExpenseRow expense={row as Expense} chosen={beside ? row.id === chosen : undefined} onOpen={(e) => onOpen(e.id)} />
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {hidden > 0 && (
        <div className="px-(--page-gutter) py-4 md:px-5">
          <Button variant="secondary" fullWidth onClick={() => setLimit((n) => n + ROWS_STEP)}>
            แสดงเพิ่ม (เหลือ {hidden.toLocaleString('en-US')})
          </Button>
        </div>
      )}
    </>
  )
})

const total = (g: DayGroup<unknown>, kind: RecordListProps['kind']) => formatBaht(kind === 'income' ? g.total : -g.total)

/** "พฤ. 24 ธ.ค. ล้าง 6 ขัด 2" */
function DayHead({ group, kind }: { group: DayGroup<unknown>; kind: RecordListProps['kind'] }) {
  return (
    <>
      <span className="font-semibold">{group.label}</span>{' '}
      <span className="font-normal text-text-secondary in-[th]:ml-2">{kind === 'income' ? jobsOf(group) : `${group.items.length} รายการ`}</span>{' '}
    </>
  )
}

const time = (at: string) => formatBangkok(at, { hour: '2-digit', minute: '2-digit', hour12: false })

// Each cell paints its own part of the row, and one pixel past its edge in the same colour: at
// 125% screen scaling the cells end between two pixels, and light lines showed between them
const STICKY = 'sticky h-10 bg-(--cell) shadow-[0_0_0_1px_var(--cell)] align-middle first:pl-5 last:pr-5'
const TH = cn(STICKY, 'top-0 z-2 px-1.5 text-left font-normal whitespace-nowrap text-text-secondary [--cell:var(--color-surface)] 2xl:px-2')
const DAY = cn(STICKY, 'top-10 z-1 [--cell:var(--color-surface-2)]')
const TD = 'h-13 border-t border-border bg-(--cell) px-1.5 py-1 align-middle shadow-[1px_0_0_0_var(--cell)] transition-[background-color,box-shadow] duration-150 first:pl-5 last:pr-5 2xl:px-2'

/** From 1000px. The heads and the day stay in sight while the rows scroll under them */
function DataTable({ kind, groups, chosen, onOpen }: Omit<RecordListProps, 'groups'> & { groups: readonly DayGroup<AppRecord | Expense>[] }) {
  const full = useMediaQuery(FULL_TABLE)
  const heads = kind === 'income' ? [full && 'เวลา', 'ทะเบียน', full && 'ประเภทรถ', 'งาน', 'ลูกค้า', 'สถานะ', 'ราคา'] : [full && 'เวลา', 'รายการ', 'หมายเหตุ', 'จำนวนเงิน']
  const columns = heads.filter((h) => h !== false)
  return (
    <table className="w-full border-separate border-spacing-0 text-body">
      <caption className="sr-only">{kind === 'income' ? 'รายการรายรับ' : 'รายการรายจ่าย'}</caption>
      <thead>
        <tr>
          {columns.map((h, i) => (
            <th key={h} scope="col" className={cn(TH, i === columns.length - 1 && 'text-right')}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      {groups.map((g) => (
        <tbody key={g.day}>
          <tr>
            <th scope="rowgroup" colSpan={columns.length - 1} className={cn(DAY, 'text-left')}>
              <DayHead group={g} kind={kind} />
            </th>
            <td className={cn(DAY, 'text-right text-subheading whitespace-nowrap')}>{total(g, kind)}</td>
          </tr>
          {g.items.map((row) =>
            kind === 'income' ? (
              <IncomeCells key={row.id} record={row as ShownRecord} full={full} chosen={row.id === chosen} onOpen={onOpen} />
            ) : (
              <ExpenseCells key={row.id} expense={row as ShownExpense} full={full} chosen={row.id === chosen} onOpen={onOpen} />
            ),
          )}
        </tbody>
      ))}
    </table>
  )
}

/** The whole row can be pressed; for the keyboard and screen readers its button is the plate, or the name of what was paid */
function PressRow({ chosen, onPress, children }: { chosen: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <tr
      onClick={onPress}
      className={cn(
        'cursor-pointer',
        // The quiet grey of "ชำระแล้ว" is too quiet on the green of the dark theme
        chosen ? '[--cell:var(--color-action-primary-subtle)] [--color-text-tertiary:var(--color-text-secondary)]' : '[--cell:transparent] hover:[--cell:var(--color-surface-2)]',
      )}
    >
      {children}
    </tr>
  )
}

const ROW_BUTTON = 'focus-ring scroll-mt-24 rounded-sm text-left'

function IncomeCells({ record: r, full, chosen, onOpen }: { record: ShownRecord; full: boolean; chosen: boolean; onOpen: (id: string) => void }) {
  return (
    <PressRow chosen={chosen} onPress={() => tapIncome(r, () => onOpen(r.id))}>
      {full && <td className={cn(TD, 'text-text-secondary')}>{time(r.created_at)}</td>}
      <td className={TD}>
        <button type="button" aria-pressed={chosen} className={ROW_BUTTON}>
          <Plate plate={r.plate} className="min-w-25" /> <span className="sr-only">{pendingTap(r.outbox, r.client_request_id)?.hint ?? 'ดูรายละเอียด'}</span>
        </button>
      </td>
      {full && <td className={cn(TD, 'whitespace-nowrap')}>{r.services?.[0]}</td>}
      <td className={cn(TD, 'whitespace-nowrap')}>
        <JobMark type={r.type} />
      </td>
      {/* A car without a name stays blank, as on phones; read aloud it is the general customer (QA DEF-15) */}
      <td className={cn(TD, 'w-full')}>{r.customer_name ? <span className="wrap-anywhere">{r.customer_name}</span> : <span className="sr-only">{DEFAULT_CUSTOMER_NAME}</span>}</td>
      <td className={cn(TD, 'text-caption whitespace-nowrap')}>
        <span className="grid justify-items-start">
          <PayStatus unpaid={r.payment_status === 'unpaid'} outbox={r.outbox} />
        </span>
      </td>
      <td className={cn(TD, 'text-right text-subheading')}>{formatBaht(r.price)}</td>
    </PressRow>
  )
}

function ExpenseCells({ expense: e, full, chosen, onOpen }: { expense: ShownExpense; full: boolean; chosen: boolean; onOpen: (id: string) => void }) {
  return (
    <PressRow chosen={chosen} onPress={() => tapExpense(e, () => onOpen(e.id))}>
      {full && <td className={cn(TD, 'text-text-secondary')}>{time(e.created_at)}</td>}
      <td className={cn(TD, 'min-w-40')}>
        <button type="button" aria-pressed={chosen} className={ROW_BUTTON}>
          <span className="text-subheading wrap-anywhere">{e.title}</span> <span className="sr-only">{pendingTap(e.outbox, e.client_request_id)?.hint ?? 'ดูรายละเอียด'}</span>
        </button>
      </td>
      {/* One line of it: the whole note is in the details */}
      <td className={cn(TD, 'w-1/2 max-w-0 truncate text-text-secondary')}>{e.note}</td>
      <td className={cn(TD, 'text-right whitespace-nowrap')}>
        <span className="text-subheading">{formatBaht(-e.amount)}</span>
        {e.outbox && (
          <span className="block text-caption">
            <SendStatus status={e.outbox} />
          </span>
        )}
      </td>
    </PressRow>
  )
}

/** Nothing to list: say why, and what finds it */
export function NothingFound({
  filters,
  filtered,
  elsewhere,
  onYear,
  onClearSearch,
  onClear,
}: {
  filters: HistoryFilters
  /** Filters other than the search narrow the list */
  filtered: boolean
  /** Matches in other months of the year; null while that is not known yet */
  elsewhere: number | null
  onYear: () => void
  onClearSearch: () => void
  onClear: () => void
}) {
  const income = filters.tab === 'income'
  if (filtered || (filters.day && !filters.q))
    return (
      <EmptyState
        title={filtered ? 'ไม่พบรายการที่ตรงกับตัวกรอง' : `ไม่มี${income ? 'รายรับ' : 'รายจ่าย'}ในวันนี้`}
        action={
          <Button variant="secondary" onClick={onClear}>
            {filtered ? 'ล้างตัวกรอง' : 'ดูทั้งเดือน'}
          </Button>
        }
      />
    )
  if (filters.q) {
    const nowhere = filters.month !== 0 && elsewhere === 0
    const title = `ไม่พบใน${nowhere ? inPeriod({ ...filters, month: 0 }) : inPeriod(filters)}`
    const next = elsewhere ? (
      <Elsewhere year={filters.year} count={elsewhere} onYear={onYear} />
    ) : (
      <Button variant="secondary" onClick={onClearSearch}>
        ล้างคำค้นหา
      </Button>
    )
    if (!income) return <EmptyState title={title} action={next} />
    return (
      <div className="grid grid-cols-1 justify-items-center gap-3 px-(--page-gutter) py-10 text-center">
        {/* What was typed, as the plate that is not here */}
        <span className="grid max-w-full grid-cols-1 [--color-on-plate:var(--color-text-tertiary)]">
          <Plate plate={filters.q.trim()} size="lg" />
        </span>
        <p className="text-subheading text-text">{title}</p>
        {next}
      </div>
    )
  }
  return <EmptyState title={`ไม่มี${income ? 'รายรับ' : 'รายจ่าย'}ใน${inPeriod(filters)}`} />
}

/** The search looks in the month shown; what it would find in the rest of the year */
export function Elsewhere({ year, count, onYear }: { year: number; count: number; onYear: () => void }) {
  return (
    <div className="flex w-full max-w-120 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md bg-surface-2 py-2 pr-2 pl-4 text-left text-body">
      <p>
        เดือนอื่นในปี {year + 543} มีอีก {count.toLocaleString('en-US')} รายการ
      </p>
      <Button variant="secondary" onClick={onYear}>
        ดูทั้งปี
      </Button>
    </div>
  )
}
