import type { Style, Workbook } from 'exceljs'
import { cellText } from '@/lib/spreadsheet-text'
import { toBangkokDay } from '@/lib/time/bangkok'
import type { Expense, Record as AppRecord } from '@/types'
import { band, count, DATE, edge, excelDate, fill, font, formula, letter, line, paper, put, sameMonth, sumOf, type Look } from './sheet'
import { columnWidth, textWidth } from './text-width'
import type { BookInfo, MonthRef } from './types'

// Every car and every expense, one row each, and the figures of each month worked out from them.
// The figures are Excel formulas over these rows, so any total can be checked by clicking on it.

export const JOB = { wash: 'ล้างรถ', polish: 'ขัดสี' } as const
export const STATUS = { paid: 'ชำระแล้ว', unpaid: 'ค้างชำระ' } as const

/** What someone typed: never a formula (T6), and nothing when it was left empty */
const typed = (value: string | null | undefined): string => cellText((value ?? '').trim(), '')
/** A plate as it is read on the car: "กข 1234" */
const plateText = (value: string): string => typed(value).replace(/^(\d?[ก-ฮ]{1,3})\s*-?\s*(\d{1,4})$/, '$1 $2')

export interface IncomeRow {
  no: number
  date: string
  plate: string
  job: string
  type: string
  brand: string
  who: string
  note: string
  status: string
  money: number
}

export interface ExpenseRow {
  no: number
  date: string
  title: string
  note: string
  money: number
}

export const toIncomeRow = (r: AppRecord, i: number): IncomeRow => ({
  no: i + 1,
  date: toBangkokDay(r.created_at),
  plate: plateText(r.plate),
  job: JOB[r.type],
  type: typed(r.services?.[0]),
  brand: typed(r.services?.[1]),
  who: typed(r.customer_name),
  note: typed(r.services?.[2]),
  status: r.payment_status === 'paid' ? STATUS.paid : STATUS.unpaid,
  money: r.price || 0,
})

export const toExpenseRow = (e: Expense, i: number): ExpenseRow => ({
  no: i + 1,
  date: toBangkokDay(e.created_at),
  title: typed(e.title),
  note: typed(e.note),
  money: e.amount || 0,
})

interface Column<R> {
  key: keyof R & string
  title: string
  right?: boolean
  bold?: boolean
  soft?: boolean
  indent?: number
  /** Widest in pixels: longer text goes onto more lines */
  max?: number
  min?: number
}

const INCOME: ReadonlyArray<Column<IncomeRow>> = [
  { key: 'no', title: 'ลำดับ', right: true, soft: true },
  { key: 'date', title: 'วันที่', indent: 1 },
  { key: 'plate', title: 'ทะเบียน', bold: true },
  { key: 'job', title: 'งาน' },
  { key: 'type', title: 'ประเภทรถ' },
  { key: 'brand', title: 'ยี่ห้อ' },
  { key: 'who', title: 'ลูกค้า', max: 212 },
  { key: 'note', title: 'หมายเหตุ', max: 164 },
  { key: 'status', title: 'สถานะ' },
  { key: 'money', title: 'ราคา (บาท)', right: true },
]

const EXPENSE: ReadonlyArray<Column<ExpenseRow>> = [
  { key: 'no', title: 'ลำดับ', right: true, soft: true },
  { key: 'date', title: 'วันที่', indent: 1 },
  { key: 'title', title: 'รายการ', max: 260, min: 200 },
  { key: 'note', title: 'หมายเหตุ', max: 260, min: 200 },
  { key: 'money', title: 'จำนวนเงิน (บาท)', right: true },
]

/** The cells of one column of a list, for the formulas on the other sheets */
export interface ListRef {
  any: boolean
  at: (key: string) => string
}

export interface ListOptions {
  look: Look
  info: BookInfo
  period: string
  money: string
  internal: boolean
}

const HEADER = 4
const FIRST = HEADER + 1
const SIZE = 10.5

function addList<R extends { date: string; money: number }>(
  wb: Workbook,
  name: 'รายรับ' | 'รายจ่าย',
  columns: ReadonlyArray<Column<R>>,
  rows: readonly R[],
  { look, info, period, money, internal }: ListOptions,
): ListRef {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: HEADER, showGridLines: false }] })
  const n = columns.length
  const last = letter(n - 1)
  const end = FIRST + rows.length - 1
  const total = sumOf(rows, (r) => r.money)
  const text = (row: R, key: keyof R) => row[key] as string | number
  // Room for the filter button beside a heading that sits on the right
  const indent = (c: Column<R>) => (internal && c.right ? 2 : (c.indent ?? 0))

  const room = columns.map((c) => {
    const widest = (row: R) => {
      if (c.key === 'money') return textWidth(count(row.money) + (money.includes('.00') ? '.00' : ''), SIZE, true) + indent(c) * 9
      return c.key === 'date' ? 92 : textWidth(text(row, c.key), SIZE, c.bold)
    }
    const heading = textWidth(c.title, SIZE, true) + (internal ? 18 : 0)
    const need = rows.reduce((most, row) => Math.max(most, widest(row)), heading) + 14 + (c.key === 'no' && internal ? 4 : 0)
    return Math.min(Math.max(need, c.min ?? 0, c.key === 'money' ? 96 : 0), c.max ?? 400)
  })
  columns.forEach((_, i) => {
    ws.getColumn(i + 1).width = columnWidth(room[i])
  })

  // What this is, and for which months
  const title = `${name}ทุกรายการ`
  if (internal) {
    band(ws, n, title, period)
    ws.getRow(2).height = 26
    put(ws, 'A2', `${count(rows.length)} รายการ`, look, SIZE, { color: look.soft })
    ws.mergeCells('A2:B2')
    if (rows.length) {
      // Follows the filter buttons: only the rows on show are added up
      put(ws, `${last}2`, formula(`SUBTOTAL(109,${last}${FIRST}:${last}${end})`, total), look, 12, { bold: true, align: 'right', format: money, indent: 2 })
      put(ws, `${letter(n - 3)}2`, 'รวมเฉพาะแถวที่แสดง', look, SIZE, { color: look.soft, align: 'right' })
      ws.mergeCells(`${letter(n - 3)}2:${letter(n - 2)}2`)
    }
    ws.getRow(3).height = 6
  } else {
    const cut = n > 5 ? 3 : 2
    ws.getRow(1).height = 24
    put(ws, 'A1', title, look, 14, { bold: true })
    ws.mergeCells(`A1:${letter(n - cut - 1)}1`)
    put(ws, `${letter(n - cut)}1`, period, look, SIZE, { align: 'right' })
    ws.mergeCells(`${letter(n - cut)}1:${last}1`)
    ws.getRow(2).height = 18
    put(ws, 'A2', info.shop.name, look, SIZE, { color: look.soft })
    ws.mergeCells(`A2:${last}2`)
    ws.getRow(3).height = 6
    edge(ws, 3, 1, n, { bottom: line('medium', look.accent) })
  }

  ws.getRow(HEADER).height = 24
  columns.forEach((c, i) => {
    const cell = put(ws, `${letter(i)}${HEADER}`, c.title, look, SIZE, { bold: true, align: c.right ? 'right' : 'left', color: internal ? look.accent : look.ink, indent: indent(c) })
    if (look.head) cell.fill = fill(look.head)
  })
  edge(ws, HEADER, 1, n, { bottom: line('thin', look.rule) })

  if (!rows.length) {
    put(ws, `A${FIRST}`, 'ไม่มีรายการในช่วงนี้', look, SIZE, { color: look.soft })
    ws.mergeCells(`A${FIRST}:${last}${FIRST}`)
    ws.getRow(FIRST).height = 28
  }

  // One style for each column, shared by its cells: exceljs works each style out only once, which
  // makes the file of a whole year a good deal quicker on a phone
  const styleOf = (c: Column<R>, unpaid: boolean): Partial<Style> => ({
    font: font(look, SIZE, { bold: c.bold || unpaid, color: unpaid ? look.due : c.soft || c.key === 'status' ? look.soft : look.ink }),
    alignment: { vertical: 'middle', horizontal: c.right ? 'right' : 'left', wrapText: !!c.max, indent: indent(c) },
    border: { bottom: line('thin', look.hair) },
    ...(c.key === 'date' ? { numFmt: DATE.day } : c.key === 'money' ? { numFmt: money } : {}),
  })
  const styles = columns.map((c) => ({ usual: styleOf(c, false), unpaid: styleOf(c, true) }))

  rows.forEach((row, i) => {
    const at = FIRST + i
    const lines = columns.map((c, j) => (c.max ? Math.ceil((textWidth(text(row, c.key), SIZE) * 1.06) / (room[j] - 10)) : 1))
    const sheetRow = ws.getRow(at)
    sheetRow.height = Math.max(20, Math.max(1, ...lines) * 17 + 3)
    columns.forEach((c, j) => {
      const value = text(row, c.key)
      const unpaid = c.key === 'status' && value === STATUS.unpaid
      const cell = sheetRow.getCell(j + 1)
      if (value !== '') cell.value = c.key === 'date' ? excelDate(String(value)) : value
      cell.style = unpaid ? styles[j].unpaid : styles[j].usual
    })
  })

  if (rows.length && internal) ws.autoFilter = `A${HEADER}:${last}${end}`
  // The bank's lists end with their total, like a statement
  if (rows.length && !internal) {
    const at = end + 1
    ws.getRow(at).height = 26
    put(ws, `A${at}`, `รวม ${count(rows.length)} รายการ`, look, 11, { bold: true })
    ws.mergeCells(`A${at}:${letter(n - 2)}${at}`)
    put(ws, `${last}${at}`, formula(`SUM(${last}${FIRST}:${last}${end})`, total), look, 11, { bold: true, align: 'right', format: money })
    edge(ws, at, 1, n, { top: line('thin', look.ink), bottom: line('double', look.ink) })
  }

  paper(ws, info, `${title} ${period}`, { titles: `1:${HEADER}` })
  return {
    any: rows.length > 0,
    at: (key) => {
      const column = letter(columns.findIndex((c) => c.key === key))
      return `'${name}'!$${column}$${FIRST}:$${column}$${end}`
    },
  }
}

export const addIncomeList = (wb: Workbook, rows: readonly IncomeRow[], options: ListOptions): ListRef => addList(wb, 'รายรับ', INCOME, rows, options)
export const addExpenseList = (wb: Workbook, rows: readonly ExpenseRow[], options: ListOptions): ListRef => addList(wb, 'รายจ่าย', EXPENSE, rows, options)

// ── The months of the range, or the days when it is one month ──

export interface Period {
  /** "2026-12", or "2026-12-24" for a day */
  key: string
  date: string
  income: number
  due: number
  out: number
  wash: number
  polish: number
}

export interface Periods {
  byDay: boolean
  list: Period[]
  total: Pick<Period, 'income' | 'due' | 'out' | 'wash' | 'polish'>
}

export function toPeriods(income: readonly IncomeRow[], expenses: readonly ExpenseRow[], from: MonthRef, to: MonthRef): Periods {
  const byDay = sameMonth(from, to)
  const keyOf = (row: { date: string }) => (byDay ? row.date : row.date.slice(0, 7))
  const keys = new Set([...income, ...expenses].map(keyOf))
  if (!byDay && keys.size) {
    // From the first month with anything in it to the last one, none skipped in between
    const dated = [...keys].sort()
    let [year, month] = dated[0].split('-').map(Number)
    for (let key = dated[0]; key < dated[dated.length - 1]; ) {
      if (month === 12) {
        year++
        month = 1
      } else month++
      key = `${year}-${String(month).padStart(2, '0')}`
      keys.add(key)
    }
  }
  const byKey = new Map<string, Period>(
    [...keys].sort().map((key) => [key, { key, date: byDay ? key : `${key}-01`, income: 0, due: 0, out: 0, wash: 0, polish: 0 }]),
  )
  for (const row of income) {
    const p = byKey.get(keyOf(row))!
    p.income += row.money
    if (row.status === STATUS.unpaid) p.due += row.money
    p[row.job === JOB.wash ? 'wash' : 'polish']++
  }
  for (const row of expenses) byKey.get(keyOf(row))!.out += row.money
  const list = [...byKey.values()]
  const sum = (key: 'income' | 'due' | 'out' | 'wash' | 'polish') => sumOf(list, (p) => p[key])
  return { byDay, list, total: { income: sum('income'), due: sum('due'), out: sum('out'), wash: sum('wash'), polish: sum('polish') } }
}

/** Formulas over the lists. `cell` holds the day, or the first day of the month */
export function periodFormulas(income: ListRef, expenses: ListRef, byDay: boolean) {
  const during = (list: ListRef, cell: string) =>
    byDay ? `${list.at('date')},${cell}` : `${list.at('date')},">="&${cell},${list.at('date')},"<"&EDATE(${cell},1)`
  const orZero = (list: ListRef, text: () => string) => (list.any ? text() : '0')
  return {
    income: (cell: string) => orZero(income, () => `SUMIFS(${income.at('money')},${during(income, cell)})`),
    due: (cell: string) => orZero(income, () => `SUMIFS(${income.at('money')},${income.at('status')},"${STATUS.unpaid}",${during(income, cell)})`),
    cars: (cell: string, job: string) => orZero(income, () => `COUNTIFS(${income.at('job')},"${job}",${during(income, cell)})`),
    out: (cell: string) => orZero(expenses, () => `SUMIFS(${expenses.at('money')},${during(expenses, cell)})`),
    withStatus: (status: string) => orZero(income, () => `SUMIFS(${income.at('money')},${income.at('status')},"${status}")`),
  }
}
