import type { CellValue, Workbook } from 'exceljs'
import { bangkokToday } from '@/lib/time/bangkok'
import { BANK, count, DATE, edge, excelDate, formula, line, longDay, monthName, newBook, paper, periodText, put, type CellStyle } from './sheet'
import { addExpenseList, addIncomeList, JOB, periodFormulas, STATUS, toExpenseRow, toIncomeRow, toPeriods } from './rows'
import type { BookInfo, ExportData } from './types'

// ฉบับธนาคาร: one A4 page to read (who, the totals, month by month, a place to sign), then
// every car and every expense behind it.

const MONEY = '#,##0.00'
const MONEY_OR_DASH = '#,##0.00;-#,##0.00;"-"'
const CARS_OR_DASH = '#,##0;-#,##0;"-"'
/** The first month (or day) of the table */
const FIRST = 16
/** More days or months than fit on one page and stay readable */
const ONE_PAGE = 31

export function bankBook({ records, expenses }: ExportData, info: BookInfo): Workbook {
  const { from, to, shop, now } = info
  const look = BANK
  const period = periodText(from, to)
  const today = bangkokToday(now)
  const title = `สรุปรายรับและรายจ่าย ${period}`
  const income = records.map(toIncomeRow)
  const spent = expenses.map(toExpenseRow)
  const periods = toPeriods(income, spent, from, to)
  const total = periods.total

  const wb = newBook(info, title)
  const ws = wb.addWorksheet('ใบสรุป', { views: [{ showGridLines: false }] })
  const lists = { look, info, period, money: MONEY, internal: false }
  const incomeList = addIncomeList(wb, income, lists)
  const expenseList = addExpenseList(wb, spent, lists)
  const figures = periodFormulas(incomeList, expenseList, periods.byDay)

  ;[19, 10, 10, 15.5, 14.5, 15.5, 16.5].forEach((width, i) => {
    ws.getColumn(i + 1).width = width
  })
  const height = (row: number, points: number) => {
    ws.getRow(row).height = points
  }
  const under = (row: number, style: 'hair' | 'thin' | 'medium' | 'thick' | 'double', color: string) => edge(ws, row, 1, 7, { bottom: line(style, color) })
  const text = (range: string, value: CellValue, size: number, style: CellStyle = {}) => {
    put(ws, range.split(':')[0], value, look, size, style)
    if (range.includes(':')) ws.mergeCells(range)
  }

  // Letterhead: who on the left, what and when on the right
  height(1, 28)
  text('A1:D1', shop.name, 17, { bold: true })
  text('E1:G1', 'สรุปรายรับและรายจ่าย', 14, { bold: true, align: 'right' })
  height(2, 32)
  text('A2:D2', shop.address, 10, { color: look.soft, wrap: true })
  text('E2:G2', period, 11, { align: 'right' })
  height(3, 18)
  text('A3:D3', `โทร ${shop.phone}`, 10, { color: look.soft })
  text('E3:G3', `ออกเอกสารวันที่ ${longDay(today)}`, 10, { color: look.soft, align: 'right' })
  height(4, 8)
  under(4, 'thick', look.accent)
  height(5, 22)

  // The totals first: the parts of the income in the inner column, totals in the outer one
  const end = FIRST + periods.list.length - 1
  const sumRow = end + 1
  const heading = (row: number, label: string) => {
    height(row, 20)
    text(`A${row}`, label, 12, { bold: true })
    text(`G${row}`, 'บาท', 10, { color: look.soft, align: 'right' })
  }
  const line1 = (row: number, label: string, detail: string, value: CellValue) => {
    height(row, 24)
    text(`A${row}`, label, 11)
    text(`B${row}:E${row}`, detail, 10, { color: look.soft })
    text(`G${row}`, value, 11, { align: 'right', format: MONEY })
  }
  const part = (row: number, label: string, value: CellValue) => {
    height(row, 20)
    text(`A${row}:C${row}`, label, 10.5, { color: look.soft, indent: 2 })
    text(`E${row}`, value, 10.5, { color: look.soft, align: 'right', format: MONEY })
  }
  heading(6, 'ยอดรวม')
  under(6, 'thin', look.rule)
  line1(7, 'รายรับ', `ล้างรถ ${count(total.wash)} คัน  ขัดสี ${count(total.polish)} คัน`, formula(`D${sumRow}`, total.income))
  part(8, 'รับเงินแล้ว', formula(figures.withStatus(STATUS.paid), total.income - total.due))
  part(9, 'ค้างชำระ', formula(figures.withStatus(STATUS.unpaid), total.due))
  line1(10, 'รายจ่าย', `${count(spent.length)} รายการ`, formula(`F${sumRow}`, total.out))
  under(10, 'thin', look.rule)
  height(11, 32)
  text('A11', 'คงเหลือ', 14, { bold: true })
  text('G11', formula('G7-G10', total.income - total.out), 14, { bold: true, align: 'right', format: MONEY })
  under(11, 'double', look.ink)
  height(12, 26)

  // Month by month, or day by day when it is one month
  heading(13, periods.byDay ? 'แยกตามวัน' : 'แยกตามเดือน')
  height(14, 2)
  height(15, 24)
  ;[periods.byDay ? 'วันที่' : 'เดือน', 'ล้างรถ (คัน)', 'ขัดสี (คัน)', 'รายรับ', 'ค้างชำระ', 'รายจ่าย', 'คงเหลือ'].forEach((label, i) => {
    text(`${'ABCDEFG'[i]}15`, label, 10.5, { bold: true, align: i ? 'right' : 'left' })
  })
  edge(ws, 15, 1, 7, { top: line('thin', look.rule), bottom: line('thin', look.ink) })
  periods.list.forEach((p, i) => {
    const row = FIRST + i
    const date = `$A${row}`
    height(row, periods.byDay ? 19 : 21)
    text(`A${row}`, excelDate(p.date), 10.5, { format: periods.byDay ? DATE.day : DATE.month })
    const figure = (column: string, value: CellValue, format: string, color = look.ink) => text(`${column}${row}`, value, 10.5, { align: 'right', format, color })
    figure('B', formula(figures.cars(date, JOB.wash), p.wash), CARS_OR_DASH)
    figure('C', formula(figures.cars(date, JOB.polish), p.polish), CARS_OR_DASH)
    figure('D', formula(figures.income(date), p.income), MONEY_OR_DASH)
    figure('E', formula(figures.due(date), p.due), MONEY_OR_DASH, look.soft)
    figure('F', formula(figures.out(date), p.out), MONEY_OR_DASH)
    figure('G', formula(`D${row}-F${row}`, p.income - p.out), MONEY_OR_DASH)
    under(row, 'thin', look.hair)
  })
  height(sumRow, 26)
  text(`A${sumRow}`, 'รวม', 11, { bold: true })
  const sum = (column: string, value: number, format: string) =>
    text(`${column}${sumRow}`, formula(`SUM(${column}${FIRST}:${column}${end})`, value), 11, { bold: true, align: 'right', format })
  sum('B', total.wash, CARS_OR_DASH)
  sum('C', total.polish, CARS_OR_DASH)
  sum('D', total.income, MONEY_OR_DASH)
  sum('E', total.due, MONEY_OR_DASH)
  sum('F', total.out, MONEY_OR_DASH)
  text(`G${sumRow}`, formula(`D${sumRow}-F${sumRow}`, total.income - total.out), 11, { bold: true, align: 'right', format: MONEY_OR_DASH })
  edge(ws, sumRow, 1, 7, { top: line('thin', look.ink), bottom: line('double', look.ink) })

  // What the figures mean
  let row = sumRow + 1
  height(row, 14)
  const notes = [
    'รายรับคือค่าบริการของรถทุกคันในช่วงนี้ รวมคันที่ลูกค้ายังค้างชำระ',
    'คงเหลือคือรายรับลบรายจ่าย',
    `รายการทั้งหมดอยู่ในแผ่นถัดไป รายรับ ${count(income.length)} รายการ รายจ่าย ${count(spent.length)} รายการ`,
  ]
  // The last month is not over yet
  const [year, month, day] = today.split('-').map(Number)
  if (to.year === year && to.month === month && day !== new Date(year, month, 0).getDate()) notes.splice(2, 0, `เดือน${monthName(to)}นับถึงวันที่ ${day}`)
  for (const note of notes) {
    row++
    height(row, 17)
    text(`A${row}:G${row}`, note, 9.5, { color: look.soft })
  }

  // Signature
  height(row + 1, 26)
  row += 2
  const signLine = (at: number, label: string) => {
    height(at, 22)
    text(`D${at}`, label, 10.5, { align: 'right' })
    ws.mergeCells(`E${at}:G${at}`)
    edge(ws, at, 5, 7, { bottom: line('hair', look.soft) })
  }
  signLine(row, 'ลงชื่อ')
  height(row + 1, 18)
  text(`E${row + 1}:G${row + 1}`, 'ผู้จัดทำ', 10, { color: look.soft, align: 'center' })
  signLine(row + 2, 'วันที่')

  paper(ws, info, title, { pages: periods.list.length > ONE_PAGE ? 0 : 1 })
  ws.pageSetup.printArea = `A1:G${row + 2}`
  return wb
}
