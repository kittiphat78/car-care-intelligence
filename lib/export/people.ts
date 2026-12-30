import type { CellValue, Workbook } from 'exceljs'
import { daysBetween } from '@/lib/time/bangkok'
import { DEFAULT_CUSTOMER_NAME, DEFAULT_CUSTOMER_NAME_UNPAID } from '@/types'
import { band, count, DATE, edge, excelDate, fill, formula, GREEN, letter, line, paper, put, rgb, shortDay, sumOf, type Look } from './sheet'
import { JOB, STATUS, type IncomeRow, type Periods } from './rows'
import { columnWidth, textWidth } from './text-width'
import type { BookInfo } from './types'

// The two sheets of ฉบับภายใน about customers: who the income came from, and who still owes.

interface SheetOptions {
  look: Look
  info: BookInfo
  period: string
  money: string
}

const FIRST = 5
const SIZE = 10.5

function byCustomer(rows: readonly IncomeRow[], nameOf: (row: IncomeRow) => string): Map<string, IncomeRow[]> {
  const groups = new Map<string, IncomeRow[]>()
  for (const row of rows) {
    const name = nameOf(row)
    const group = groups.get(name)
    if (group) group.push(row)
    else groups.set(name, [row])
  }
  return groups
}

/** รายรับตามลูกค้า: the columns add up to the income of each month */
export function addCustomers(wb: Workbook, income: readonly IncomeRow[], { byDay, list: periods, total }: Periods, { look, info, period, money }: SheetOptions): void {
  // As on the overview: cars without a name count together with a customer literally named that
  const isUnnamed = (row: IncomeRow) => !row.who || row.who === DEFAULT_CUSTOMER_NAME
  // Each customer's best month is marked, once there are enough months to compare
  const markBest = !byDay && periods.length > 2
  const customers = [...byCustomer(income, (row) => (isUnnamed(row) ? '' : row.who))]
    .map(([name, rows]) => {
      const inMonth = new Map<string, number>()
      for (const r of rows) inMonth.set(r.date.slice(0, 7), (inMonth.get(r.date.slice(0, 7)) ?? 0) + r.money)
      const months = periods.map((p) => inMonth.get(p.key) ?? 0)
      return {
        name: name || DEFAULT_CUSTOMER_NAME,
        unnamed: !name,
        cars: rows.length,
        total: sumOf(rows, (r) => r.money),
        months,
        best: markBest && name ? months.indexOf(Math.max(...months)) : -1,
        job: (job: string) => sumOf(rows.filter((r) => r.job === job), (r) => r.money),
      }
    })
    .sort((a, b) => Number(a.unnamed) - Number(b.unnamed) || b.total - a.total || a.name.localeCompare(b.name, 'th'))
  type Customer = (typeof customers)[number]

  const end = FIRST + customers.length - 1
  const sumRow = end + 1
  const columnCount = 4 + (byDay ? 2 : periods.length)
  const last = letter(columnCount - 1)
  const barsWide = Math.max(columnCount, 6)
  const cents = money.includes('.00') ? '.00' : ''
  const monthWidth = Math.max(9.8, columnWidth(Math.max(0, ...periods.map((p) => textWidth(count(p.income) + cents, 11, true))) + 14))

  interface Column {
    title: string | Date
    width: number
    format: string
    total: number
    soft?: boolean
    bold?: boolean
    value: (c: Customer, row: number) => CellValue
    /** Which month of the table this column is */
    month?: number
  }
  const columns: Column[] = [
    {
      title: 'รวม (บาท)', width: 13, format: money, total: total.income, bold: true,
      value: (c, row) => formula(byDay ? `E${row}+F${row}` : `SUM(E${row}:${last}${row})`, c.total),
    },
    {
      title: 'สัดส่วน', width: 9, format: '0%', total: 1, soft: true,
      value: (c, row) => formula(`IF(B$${sumRow}=0,0,B${row}/B$${sumRow})`, total.income ? c.total / total.income : 0),
    },
    { title: 'คัน', width: 7.5, format: '#,##0', total: income.length, soft: true, value: (c) => c.cars },
    ...(byDay
      ? [JOB.wash, JOB.polish].map((job): Column => ({
          title: `${job} (บาท)`, width: 14, format: money, total: sumOf(customers, (c) => c.job(job)), value: (c) => c.job(job),
        }))
      : periods.map((p, month): Column => ({
          title: excelDate(p.date), width: monthWidth, format: money, total: p.income, month, value: (c) => c.months[month],
        }))),
  ]

  const ws = wb.addWorksheet('ลูกค้า', { views: [{ state: 'frozen', xSplit: 1, ySplit: 4, showGridLines: false }], properties: { tabColor: rgb(GREEN) } })
  const nameWidth = columnWidth(Math.min(300, customers.reduce((most, c) => Math.max(most, textWidth(c.name, SIZE) * 1.06 + 16), 170)))
  ws.getColumn(1).width = nameWidth
  columns.forEach((c, i) => {
    ws.getColumn(i + 2).width = c.width
  })

  band(ws, barsWide, 'รายรับตามลูกค้า', period)
  ws.getRow(2).height = 26
  const note = byDay ? 'แถวรวมเท่ากับรายรับของเดือนนี้' : `แถวรวมเท่ากับรายรับของเดือนนั้น${markBest ? '  ช่องสีเขียวคือเดือนที่ลูกค้ารายนั้นยอดสูงสุด' : ''}`
  put(ws, 'A2', note, look, SIZE, { color: look.soft })
  ws.mergeCells(`A2:${letter(barsWide - 1)}2`)
  ws.getRow(3).height = 6
  ws.getRow(4).height = 24
  put(ws, 'A4', 'ลูกค้า', look, SIZE, { bold: true, color: look.accent })
  columns.forEach((c, i) => {
    put(ws, `${letter(i + 1)}4`, c.title, look, SIZE, { bold: true, align: 'right', color: look.accent, format: c.title instanceof Date ? DATE.monthShort : undefined })
  })
  for (let i = 1; i <= columnCount; i++) ws.getCell(4, i).fill = fill(look.head!)
  edge(ws, 4, 1, columnCount, { bottom: line('thin', look.rule) })

  customers.forEach((customer, i) => {
    const row = FIRST + i
    const lines = Math.ceil((textWidth(customer.name, SIZE) * 1.06) / (nameWidth * 7 - 12))
    ws.getRow(row).height = Math.max(22, lines * 17 + 5)
    put(ws, `A${row}`, customer.name, look, SIZE, { wrap: true })
    columns.forEach((c, j) => {
      const value = c.value(customer, row)
      const best = c.month === customer.best
      const cell = put(ws, `${letter(j + 1)}${row}`, value, look, SIZE, { align: 'right', bold: c.bold || best, color: c.soft || value === 0 ? look.soft : look.ink, format: c.format })
      if (best) cell.fill = fill('d3e4d8')
    })
    edge(ws, row, 1, columnCount, { bottom: line('thin', look.hair) })
  })

  if (customers.length) {
    ws.getRow(sumRow).height = 27
    put(ws, `A${sumRow}`, 'รวม', look, 11, { bold: true })
    columns.forEach((c, i) => {
      const at = letter(i + 1)
      put(ws, `${at}${sumRow}`, formula(`SUM(${at}${FIRST}:${at}${end})`, c.total), look, c.format === '0%' ? SIZE : 11, { bold: true, align: 'right', format: c.format })
    })
    edge(ws, sumRow, 1, columnCount, { top: line('thin', look.accent), bottom: line('medium', look.accent) })
  } else {
    put(ws, 'A5', 'ไม่มีรายรับในช่วงนี้', look, SIZE, { color: look.soft })
  }
  paper(ws, info, `รายรับตามลูกค้า ${period}`, { landscape: columnCount > 8, titles: '1:4' })
}

/** Days owed from which the figure turns orange, as on the debts page */
const LATE = 14
/** Points of rows that still read well when squeezed onto one A4 page */
const ONE_PAGE = 744 * 1.25

/** ลูกค้าค้างชำระ: each customer with what they owe, then their cars, oldest first */
export function addDebts(wb: Workbook, income: readonly IncomeRow[], { look, info, period, money, today }: SheetOptions & { today: string }): void {
  const daysOwed = (row: IncomeRow) => Math.max(0, daysBetween(row.date, today))
  const groups = [...byCustomer(income.filter((r) => r.status === STATUS.unpaid), (row) => row.who)]
    .map(([name, cars]) => ({
      name: name || DEFAULT_CUSTOMER_NAME_UNPAID,
      cars,
      total: sumOf(cars, (r) => r.money),
      days: cars.reduce((most, r) => Math.max(most, daysOwed(r)), 0),
    }))
    .sort((a, b) => b.total - a.total || b.days - a.days)

  const ws = wb.addWorksheet('ค้างชำระ', { views: [{ state: 'frozen', ySplit: 4, showGridLines: false }], properties: { tabColor: rgb(GREEN) } })
  ;[36, 11, 13, 15, 15].forEach((width, i) => {
    ws.getColumn(i + 1).width = width
  })
  band(ws, 5, 'ลูกค้าค้างชำระ', period)
  ws.getRow(2).height = 26
  const cars = sumOf(groups, (g) => g.cars.length)
  put(ws, 'A2', groups.length ? `${count(groups.length)} ราย ${count(cars)} คัน นับวันถึง ${shortDay(today)}` : `นับถึง ${shortDay(today)}`, look, SIZE, { color: look.soft })
  ws.mergeCells('A2:E2')
  ws.getRow(3).height = 6
  ws.getRow(4).height = 24
  ;['ลูกค้า / ทะเบียน', 'งาน', 'วันที่', 'ค้างมา (วัน)', 'ยอดค้าง (บาท)'].forEach((label, i) => {
    put(ws, `${letter(i)}4`, label, look, SIZE, { bold: true, color: look.accent, align: i > 2 ? 'right' : 'left' }).fill = fill(look.head!)
  })
  edge(ws, 4, 1, 5, { bottom: line('thin', look.rule) })

  let row = FIRST
  const totals: string[] = []
  for (const group of groups) {
    const at = row
    const end = at + group.cars.length
    const late = group.days >= LATE
    totals.push(`E${at}`)
    ws.getRow(at).height = Math.max(26, Math.ceil((textWidth(group.name, 11, true) * 1.06) / 240) * 18 + 8)
    put(ws, `A${at}`, group.name, look, 11, { bold: true, wrap: true })
    put(ws, `B${at}`, `${group.cars.length} คัน`, look, SIZE, { color: look.soft })
    put(ws, `D${at}`, formula(`MAX(D${at + 1}:D${end})`, group.days), look, 11, { bold: late, align: 'right', color: late ? look.due : look.ink, format: '#,##0' })
    put(ws, `E${at}`, formula(`SUM(E${at + 1}:E${end})`, group.total), look, 11, { bold: true, align: 'right', color: look.due, format: money })
    for (let i = 1; i <= 5; i++) ws.getCell(at, i).fill = fill('f0f4f1')
    edge(ws, at, 1, 5, { top: line('thin', look.rule), bottom: line('thin', look.hair) })
    group.cars.forEach((car, i) => {
      const k = at + 1 + i
      ws.getRow(k).height = 20
      put(ws, `A${k}`, car.plate, look, SIZE, { bold: true, indent: 2 })
      put(ws, `B${k}`, car.job, look, SIZE)
      put(ws, `C${k}`, excelDate(car.date), look, SIZE, { format: DATE.day })
      put(ws, `D${k}`, daysOwed(car), look, SIZE, { align: 'right', color: look.soft, format: '#,##0' })
      put(ws, `E${k}`, car.money, look, SIZE, { align: 'right', format: money })
      edge(ws, k, 1, 5, { bottom: line('thin', look.hair) })
    })
    row = end + 1
  }

  if (groups.length) {
    ws.getRow(row).height = 27
    put(ws, `A${row}`, 'รวม', look, 11, { bold: true })
    put(ws, `E${row}`, formula(totals.join('+'), sumOf(groups, (g) => g.total)), look, 11, { bold: true, align: 'right', format: money })
    edge(ws, row, 1, 5, { top: line('thin', look.accent), bottom: line('medium', look.accent) })
  } else {
    put(ws, 'A5', 'ไม่มีลูกค้าค้างชำระในช่วงนี้', look, SIZE, { color: look.soft })
    ws.mergeCells('A5:E5')
    ws.getRow(5).height = 28
  }
  let tall = 0
  ws.eachRow((r) => {
    tall += r.height || 15
  })
  paper(ws, info, `ลูกค้าค้างชำระ ${period}`, { titles: '1:4', pages: tall < ONE_PAGE ? 1 : 0 })
}
