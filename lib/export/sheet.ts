import ExcelJS, { type Borders, type Cell, type CellFormulaValue, type CellValue, type Fill, type Font, type Workbook, type Worksheet } from 'exceljs'
import { bangkokMonthRange, formatBangkok, startOfBangkokDay } from '@/lib/time/bangkok'
import type { BookInfo, MonthRef } from './types'

// The parts both files are drawn with: the two looks, one way to write a cell, the paper.

/** Real dates, shown in Thai with the Buddhist year */
export const DATE = {
  day: '[$-107041E]d mmm yyyy',
  dayShort: '[$-107041E]d mmm',
  month: '[$-107041E]mmmm yyyy',
  monthShort: '[$-107041E]mmm yy',
}

const FONT = 'Leelawadee UI'
export const GREEN = '14402f'

export interface Look {
  ink: string
  soft: string
  hair: string
  rule: string
  accent: string
  due: string
  /** Behind the table headers */
  head: string | null
}

/** Black on white, thin lines and one dark green line */
export const BANK: Look = { ink: '1a1a1a', soft: '595959', hair: 'd9d9d9', rule: '8c8c8c', accent: GREEN, due: '1a1a1a', head: null }
/** Dark green, like the app */
export const INTERNAL: Look = { ink: '17211b', soft: '46524b', hair: 'e0e6e1', rule: '87948c', accent: GREEN, due: '983a00', head: 'dfebe2' }

export const rgb = (hex: string) => ({ argb: `FF${hex.toUpperCase()}` })
export const fill = (hex: string): Fill => ({ type: 'pattern', pattern: 'solid', fgColor: rgb(hex) })
export const line = (style: 'hair' | 'thin' | 'medium' | 'thick' | 'double', hex: string) => ({ style, color: rgb(hex) })

export const count = (n: number): string => n.toLocaleString('en-US')
export const sumOf = <T>(items: readonly T[], value: (item: T) => number): number => items.reduce((total, item) => total + value(item), 0)

/** A day ("2026-12-24") as Excel keeps it: a date without a time */
export const excelDate = (day: string): Date => new Date(`${day}T00:00:00Z`)
export const longDay = (day: string): string => formatBangkok(startOfBangkokDay(day), { day: 'numeric', month: 'long', year: 'numeric' })
export const shortDay = (day: string): string => formatBangkok(startOfBangkokDay(day), { day: 'numeric', month: 'short', year: 'numeric' })

export const monthName = (m: MonthRef): string => formatBangkok(bangkokMonthRange(m.year, m.month).start, { month: 'long' })
export const sameMonth = (a: MonthRef, b: MonthRef): boolean => a.year === b.year && a.month === b.month

/** "ธันวาคม 2569", "ตุลาคม - ธันวาคม 2569", "กันยายน 2568 - เมษายน 2569" */
export function periodText(from: MonthRef, to: MonthRef): string {
  const end = `${monthName(to)} ${to.year + 543}`
  if (sameMonth(from, to)) return end
  return `${monthName(from)}${from.year === to.year ? '' : ` ${from.year + 543}`} - ${end}`
}

export interface CellStyle {
  bold?: boolean
  color?: string
  align?: 'left' | 'center' | 'right'
  indent?: number
  wrap?: boolean
  format?: string
}

export const font = (look: Look, size: number, { bold = false, color = look.ink }: CellStyle = {}): Partial<Font> => ({
  name: FONT, family: 2, charset: 222, size, bold, color: rgb(color),
})

export function put(ws: Worksheet, at: string, value: CellValue, look: Look, size: number, style: CellStyle = {}): Cell {
  const cell = ws.getCell(at)
  cell.value = value
  cell.font = font(look, size, style)
  cell.alignment = { vertical: 'middle', horizontal: style.align ?? 'left', wrapText: !!style.wrap, indent: style.indent ?? 0 }
  if (style.format) cell.numFmt = style.format
  return cell
}

/** A formula with its value, so the figure is there before anything recalculates (previews, phones) */
export const formula = (text: string, result: number | string): CellFormulaValue => ({ formula: text, result })

/** Lines on the cells `from`-`to` of a row (1 = A), added to those already there */
export function edge(ws: Worksheet, row: number, from: number, to: number, sides: Partial<Borders>): void {
  for (let i = from; i <= to; i++) {
    const cell = ws.getCell(row, i)
    cell.border = { ...cell.border, ...sides }
  }
}

/** 0 = A, 25 = Z, 26 = AA */
export function letter(index: number): string {
  let name = ''
  for (let i = index + 1; i > 0; i = Math.floor((i - 1) / 26)) name = String.fromCharCode(65 + ((i - 1) % 26)) + name
  return name
}

export function newBook(info: BookInfo, title: string): Workbook {
  const wb = new ExcelJS.Workbook()
  wb.creator = wb.lastModifiedBy = info.shop.name
  wb.title = title
  wb.created = wb.modified = info.now
  return wb
}

/** A4, as wide as the sheet, with the shop and the page at the foot. `pages` 0 = as many as it takes */
export function paper(ws: Worksheet, info: BookInfo, what: string, { landscape = false, pages = 0, titles }: { landscape?: boolean; pages?: number; titles?: string } = {}): void {
  ws.pageSetup = {
    paperSize: 9,
    orientation: landscape ? 'landscape' : 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: pages,
    horizontalCentered: true,
    margins: { left: 0.6, right: 0.6, top: 0.65, bottom: 0.7, header: 0.3, footer: 0.35 },
    ...(titles ? { printTitlesRow: titles } : {}),
  }
  const small = `&"${FONT},Regular"&8 `
  // No "of N": Excel counts it wrong on sheets fitted to the paper
  ws.headerFooter.oddFooter = `&L${small}${`${info.shop.name}  ${what}`.replaceAll('&', '&&')}&R${small}หน้า &P`
}

/** A dark green title bar over the first `columns` columns */
export function band(ws: Worksheet, columns: number, title: string, right: string): void {
  ws.getRow(1).height = 32
  for (let i = 1; i <= columns; i++) ws.getCell(1, i).fill = fill(GREEN)
  const cut = Math.max(1, Math.ceil(columns * 0.55))
  if (cut > 1) ws.mergeCells(1, 1, 1, cut)
  if (columns > cut + 1) ws.mergeCells(1, cut + 1, 1, columns)
  const left = ws.getCell(1, 1)
  left.value = title
  left.font = font(INTERNAL, 14, { bold: true, color: 'ffffff' })
  left.alignment = { vertical: 'middle', indent: 1 }
  const end = ws.getCell(1, cut + 1)
  end.value = right
  end.font = font(INTERNAL, 10.5, { color: 'dfeae3' })
  end.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 }
}
