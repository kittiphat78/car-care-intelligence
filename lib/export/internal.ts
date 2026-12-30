import type { CellValue, DataBarRuleType, Workbook } from 'exceljs'
import { bangkokToday } from '@/lib/time/bangkok'
import { AWNING_PNG } from './awning'
import { addCustomers, addDebts } from './people'
import { addExpenseList, addIncomeList, JOB, periodFormulas, STATUS, toExpenseRow, toIncomeRow, toPeriods, type ExpenseRow, type IncomeRow } from './rows'
import { DATE, edge, excelDate, fill, formula, GREEN, INTERNAL, line, newBook, paper, periodText, put, rgb, shortDay, type CellStyle } from './sheet'
import type { BookInfo, ExportData } from './types'

// ฉบับภายใน: one page in the shop's own green (profit, then month against month), who the
// income came from, who still owes, then every row with filter buttons.

const CARS = '#,##0;-#,##0;"-"'
const CARS_CHANGE = '+#,##0;-#,##0;0'
/** The first month (or day) of the table */
const FIRST = 15

/** Satang only when there is any */
const hasSatang = (rows: ReadonlyArray<IncomeRow | ExpenseRow>) => rows.some((r) => Math.round(r.money * 100) % 100 !== 0)

export function internalBook({ records, expenses }: ExportData, info: BookInfo): Workbook {
  const look = INTERNAL
  const period = periodText(info.from, info.to)
  const today = bangkokToday(info.now)
  const income = records.map(toIncomeRow)
  const spent = expenses.map(toExpenseRow)
  const periods = toPeriods(income, spent, info.from, info.to)
  const { byDay, list: months, total } = periods
  const MONEY = `#,##0${hasSatang([...income, ...spent]) ? '.00' : ''}`
  const MONEY_OR_DASH = `${MONEY};-${MONEY};"-"`
  const MONEY_CHANGE = `+${MONEY};-${MONEY};0`

  const wb = newBook(info, `รายงานภายใน ${period}`)
  const ws = wb.addWorksheet('สรุป', { views: [{ showGridLines: false }], properties: { tabColor: rgb(GREEN) } })
  addCustomers(wb, income, periods, { look, info, period, money: MONEY_OR_DASH })
  addDebts(wb, income, { look, info, period, money: MONEY, today })
  const lists = { look, info, period, money: MONEY, internal: true }
  const incomeList = addIncomeList(wb, income, lists)
  const expenseList = addExpenseList(wb, spent, lists)
  const figures = periodFormulas(incomeList, expenseList, byDay)

  // A thin edge on both sides, then: month, income, its bar, expenses, profit (3), washes (2), polishes (2)
  ;[2, 11.5, 12, 25, 12, 13, 12.5, 9.5, 9, 10, 9, 10, 2].forEach((width, i) => {
    ws.getColumn(i + 1).width = width
  })
  const height = (row: number, points: number) => {
    ws.getRow(row).height = points
  }
  const text = (range: string, value: CellValue, size: number, style: CellStyle = {}) => {
    put(ws, range.split(':')[0], value, look, size, style)
    if (range.includes(':')) ws.mergeCells(range)
  }

  // The sign of the shop, with its awning
  for (const [row, points] of [[1, 9], [2, 30], [3, 18], [4, 10]]) {
    height(row, points)
    for (let i = 1; i <= 13; i++) ws.getCell(row, i).fill = fill(GREEN)
  }
  const onGreen = 'dfeae3'
  text('B2:H2', period, 18, { bold: true, color: 'ffffff' })
  text('B3:F3', info.shop.name, 10.5, { color: onGreen })
  text('I2:L2', 'ฉบับภายใน', 10.5, { color: onGreen, align: 'right' })
  text('I3:L3', `ข้อมูลถึง ${shortDay(today)}`, 10.5, { color: onGreen, align: 'right' })
  height(5, 18)
  ws.addImage(wb.addImage({ base64: AWNING_PNG, extension: 'png' }), { tl: { col: 0, row: 4 }, br: { col: 13, row: 5 } } as Parameters<typeof ws.addImage>[1])
  height(6, 20)

  // One big figure, then the facts behind it in two short lists
  const end = FIRST + months.length - 1
  const sumRow = end + 1
  const profit = total.income - total.out
  const cars = total.wash + total.polish
  for (const row of [7, 8, 9, 10]) height(row, 23)
  text('B7:D7', 'กำไรสุทธิ', 11, { color: look.soft })
  text('B8:D9', formula('G7-G10', profit), 30, { bold: true, format: `"฿"${MONEY};-"฿"${MONEY}` })
  text('B10:D10', profit < 0 ? 'จ่ายมากกว่ารับ' : 'รายรับลบรายจ่าย', 10.5, { color: look.soft })
  const money = (row: number, label: string, value: CellValue, kind: 'total' | 'part' | 'due' = 'total') => {
    const isTotal = kind === 'total'
    text(`E${row}:F${row}`, label, 11, { color: isTotal ? look.ink : look.soft, indent: isTotal ? 0 : 1 })
    text(`G${row}`, value, 11, { bold: kind !== 'part', align: 'right', format: MONEY, color: isTotal ? look.ink : kind === 'due' ? look.due : look.soft })
  }
  money(7, 'รายรับ', formula(`C${sumRow}`, total.income))
  money(8, 'รับเงินแล้ว', formula(figures.withStatus(STATUS.paid), total.income - total.due), 'part')
  money(9, 'ค้างชำระ', formula(figures.withStatus(STATUS.unpaid), total.due), total.due > 0 ? 'due' : 'part')
  money(10, 'รายจ่าย', formula(`E${sumRow}`, total.out))
  const fact = (row: number, label: string, value: CellValue, format: string) => {
    text(`I${row}:K${row}`, label, 11)
    text(`L${row}`, value, 11, { bold: true, align: 'right', format })
  }
  fact(7, 'ล้างรถ (คัน)', formula(`${byDay ? 'J' : 'I'}${sumRow}`, total.wash), '#,##0')
  fact(8, 'ขัดสี (คัน)', formula(`${byDay ? 'L' : 'K'}${sumRow}`, total.polish), '#,##0')
  fact(9, 'รายรับเฉลี่ยต่อคัน', formula('IF(L7+L8=0,0,G7/(L7+L8))', cars ? total.income / cars : 0), '#,##0.00')
  fact(10, 'อัตรากำไร', formula('IF(G7=0,0,B8/G7)', total.income ? profit / total.income : 0), '0.0%')
  for (const row of [7, 8, 9, 10]) {
    edge(ws, row, 5, 7, { bottom: line('thin', look.hair) })
    edge(ws, row, 9, 12, { bottom: line('thin', look.hair) })
  }

  // Month by month, each against the one before it. One month alone is shown day by day
  height(11, 24)
  height(12, 24)
  text('B12:D12', byDay ? 'รายวัน' : 'เทียบรายเดือน', 13, { bold: true })
  height(13, byDay ? 2 : 20)
  height(14, byDay ? 24 : 20)
  for (const row of byDay ? [14] : [13, 14]) for (let i = 2; i <= 12; i++) ws.getCell(row, i).fill = fill(look.head!)
  const head = (range: string, label: string, align: CellStyle['align'] = 'right') => text(range, label, 10.5, { bold: true, align, color: look.accent })
  const unit = (at: string, label: string) => text(at, label, 10, { align: 'right', color: look.accent })
  head('B14', byDay ? 'วันที่' : 'เดือน', 'left')
  head('C14', 'รายรับ')
  head('E14', 'รายจ่าย')
  if (byDay) {
    head('F14', 'กำไรสุทธิ')
    head('H14', 'ค้างชำระ')
    head('J14', 'ล้างรถ (คัน)')
    head('L14', 'ขัดสี (คัน)')
  } else {
    head('F13:H13', 'กำไรสุทธิ', 'center')
    unit('F14', 'บาท')
    unit('G14', 'เพิ่ม/ลด')
    unit('H14', '%')
    head('I13:J13', 'ล้างรถ', 'center')
    unit('I14', 'คัน')
    unit('J14', 'เพิ่ม/ลด')
    head('K13:L13', 'ขัดสี', 'center')
    unit('K14', 'คัน')
    unit('L14', 'เพิ่ม/ลด')
  }
  edge(ws, 14, 2, 12, { bottom: line('thin', look.rule) })

  months.forEach((p, i) => {
    const row = FIRST + i
    const date = `$B${row}`
    const before = months[i - 1]
    const figure = (column: string, value: CellValue, format?: string, style: CellStyle = {}) => text(`${column}${row}`, value, 10.5, { align: 'right', format, ...style })
    const soft = { color: look.soft }
    height(row, byDay ? 20 : 22)
    text(`B${row}`, excelDate(p.date), 10.5, { format: byDay ? DATE.dayShort : DATE.monthShort })
    figure('C', formula(figures.income(date), p.income), MONEY_OR_DASH, { bold: true })
    // The bar is drawn from the same figure, which is itself not shown
    figure('D', formula(`C${row}`, p.income), ';;;')
    ws.getCell(`D${row}`).alignment = { vertical: 'middle' }
    figure('E', formula(figures.out(date), p.out), MONEY_OR_DASH)
    figure('F', formula(`C${row}-E${row}`, p.income - p.out), MONEY_OR_DASH, { bold: true })
    if (byDay) {
      figure('H', formula(figures.due(date), p.due), MONEY_OR_DASH, p.due ? { bold: true, color: look.due } : soft)
      figure('J', formula(figures.cars(date, JOB.wash), p.wash), CARS)
      figure('L', formula(figures.cars(date, JOB.polish), p.polish), CARS)
    } else {
      figure('I', formula(figures.cars(date, JOB.wash), p.wash), CARS)
      figure('K', formula(figures.cars(date, JOB.polish), p.polish), CARS)
      if (before) {
        const last = before.income - before.out
        const change = p.income - p.out - last
        figure('G', formula(`F${row}-F${row - 1}`, change), MONEY_CHANGE, soft)
        figure('H', formula(`IF(F${row - 1}=0,"-",G${row}/ABS(F${row - 1}))`, last ? change / Math.abs(last) : '-'), '+0%;-0%;0%', soft)
        figure('J', formula(`I${row}-I${row - 1}`, p.wash - before.wash), CARS_CHANGE, soft)
        figure('L', formula(`K${row}-K${row - 1}`, p.polish - before.polish), CARS_CHANGE, soft)
      } else for (const column of ['G', 'H', 'J', 'L']) figure(column, '-', undefined, soft)
    }
    edge(ws, row, 2, 12, { bottom: line('thin', look.hair) })
  })

  // Bars on one scale, the newest in dark green, as in the app's chart
  const top = months.reduce((most, p) => Math.max(most, p.income), 1)
  const bars = (ref: string, color: string, priority: number) => {
    const rule: DataBarRuleType & { color: { argb: string } } = {
      type: 'dataBar',
      priority,
      cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: top }],
      color: rgb(color),
      gradient: false,
      border: false,
      minLength: 0,
      maxLength: 100,
      axisPosition: 'none',
      negativeBarColorSameAsPositive: true,
    }
    ws.addConditionalFormatting({ ref, rules: [rule] })
  }
  if (months.length > 1) bars(`D${FIRST}:D${end - 1}`, 'b5ccbd', 1)
  if (months.length) bars(`D${end}:D${end}`, GREEN, 2)

  height(sumRow, 27)
  text(`B${sumRow}`, 'รวม', 11, { bold: true })
  const sum = (column: string, value: number, format: string) =>
    text(`${column}${sumRow}`, formula(`SUM(${column}${FIRST}:${column}${end})`, value), 11, { bold: true, align: 'right', format })
  sum('C', total.income, MONEY_OR_DASH)
  sum('E', total.out, MONEY_OR_DASH)
  text(`F${sumRow}`, formula(`C${sumRow}-E${sumRow}`, profit), 11, { bold: true, align: 'right', format: MONEY_OR_DASH })
  if (byDay) sum('H', total.due, MONEY_OR_DASH)
  sum(byDay ? 'J' : 'I', total.wash, CARS)
  sum(byDay ? 'L' : 'K', total.polish, CARS)
  edge(ws, sumRow, 2, 12, { top: line('thin', look.accent), bottom: line('medium', look.accent) })

  paper(ws, info, `รายงานภายใน ${period}`, { landscape: true, pages: 1 })
  ws.pageSetup.printArea = `A1:M${sumRow + 1}`
  return wb
}
