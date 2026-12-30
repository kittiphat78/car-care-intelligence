import type { jsPDF } from 'jspdf'
import { showPlate } from '@/components/shop/plate-text'
import { SHOP } from '@/lib/shop'
import { formatBangkok, toBangkokDay } from '@/lib/time/bangkok'
import type { Record as AppRecord } from '@/types'
import { bahtText } from './baht-text'
import { widthOf, wrap, write, type Pen } from './paper'
import { drawStamp } from './stamp'

// ใบแจ้งยอด: what a customer owes, one row for every car, on as many A4 pages as it takes.
// A formal paper: black on white, thin lines, and the shop's green only in the stamp.
// The total and the signature always stand together, never on a page without a car.

export interface Bill {
  items: readonly AppRecord[]
  customer: string
  number: string
  now: Date
}

const PAGE = { width: 210, height: 297 }
const LEFT = 16
const RIGHT = PAGE.width - LEFT
const CENTRE = PAGE.width / 2

const SOFT = '#46524B'
const LINE = '#5B665F'
const ROW_LINE = '#C3CBC6'
const SHADE = '#EEF1EF'

const TEXT = 12.5
/** A row of one line, and every line more */
const ROW = 8.6
const LINE_STEP = 5.4
const TOTAL_ROW = 9.6
const SIGNATURE = 38
/** From the middle of a row down to where its letters stand */
const TO_BASELINE = TEXT * 0.118
/** The list ends here; lower on a bill of one page, which has no page number */
const END = PAGE.height - 20
const END_OF_ONE_PAGE = PAGE.height - 12

const money = (amount: number) => amount.toLocaleString('en-US', { minimumFractionDigits: 2 })
const longDate = (at: Date) => formatBangkok(at, { day: 'numeric', month: 'long', year: 'numeric' })
const shortDate = (at: string) => formatBangkok(at, { day: 'numeric', month: 'short', year: 'numeric' })
/** Older records hold "-" where nothing was chosen */
const known = (text: string | undefined) => (text && text.trim() !== '-' ? text.trim() : '')

export function drawBill(doc: jsPDF, { items, customer, number, now }: Bill): void {
  const cars = [...items].sort((a, b) => a.created_at.localeCompare(b.created_at))
  const total = cars.reduce((sum, car) => sum + car.price, 0)

  doc.setProperties({ title: `ใบแจ้งยอด ${number} ${customer}`, author: SHOP.name })
  let y = drawHead(doc, { cars, customer, number, now, total })

  // ── The table ──
  // The last column is as wide as the largest amount on the paper
  const price = RIGHT - Math.max(27, widthOf(doc, money(total), 14, true) + 5)
  const column = { date: LEFT + 15, plate: LEFT + 47, job: LEFT + 77 }
  const gap = 2
  const lines = [LEFT, column.date - gap, column.plate - gap, column.job - gap, price, RIGHT]
  const orderAt = (lines[0] + lines[1]) / 2

  const frame = (top: number, bottom: number, at: readonly number[] = lines) => {
    doc.setDrawColor(LINE).setLineWidth(0.25)
    for (const x of at) doc.line(x, top, x, bottom)
  }
  const across = (at: number) => doc.setDrawColor(LINE).setLineWidth(0.25).line(LEFT, at, RIGHT, at)
  const tableHead = (top: number) => {
    const bottom = top + ROW
    doc.setFillColor(SHADE).rect(LEFT, top, RIGHT - LEFT, ROW, 'F')
    across(top)
    across(bottom)
    frame(top, bottom)
    const base = top + 5.9
    const pen: Pen = { size: 12, bold: true }
    write(doc, 'ลำดับ', orderAt, base, { ...pen, align: 'center' })
    write(doc, 'วันที่', column.date, base, pen)
    write(doc, 'ทะเบียน', column.plate, base, pen)
    write(doc, 'รายการ', column.job, base, pen)
    write(doc, 'ราคา (บาท)', RIGHT - gap, base, { ...pen, align: 'right' })
    return bottom
  }
  const nextPage = () => {
    doc.addPage()
    // A long name must not run into the number beside it
    const [name, ...rest] = wrap(doc, customer, 104, 13, true)
    write(doc, rest.length ? `${name} …` : name, LEFT, 21, { size: 13, bold: true })
    write(doc, `ใบแจ้งยอด เลขที่ ${number}`, RIGHT, 21, { size: 12, align: 'right' })
    return tableHead(26)
  }

  const rows = cars.map((car) => {
    const plateText = showPlate(car.plate)
    const plateRoom = column.job - column.plate - 3
    let plateSize = TEXT
    while (plateSize > 10 && widthOf(doc, plateText, plateSize, true) > plateRoom) plateSize -= 0.5
    const [type, brand] = car.services ?? []
    const plate = wrap(doc, plateText, plateRoom, plateSize, true)
    const job = wrap(doc, [car.type === 'wash' ? 'ล้างรถ' : 'ขัดสี', known(type), known(brand)].filter(Boolean).join(' '), price - column.job - gap, TEXT)
    return { car, plate, plateSize, job, height: ROW + (Math.max(plate.length, job.length) - 1) * LINE_STEP }
  })
  const heightFrom = (i: number) => rows.slice(i).reduce((sum, row) => sum + row.height, 0)
  const closing = TOTAL_ROW + SIGNATURE

  y = tableHead(y)
  const end = y + heightFrom(0) + closing <= END_OF_ONE_PAGE ? END_OF_ONE_PAGE : END

  rows.forEach(({ car, plate, plateSize, job, height }, i) => {
    // The cars left would fit but not the total under them: the last two go over with it
    const goesWithTotal = i > 0 && i >= rows.length - 2 && y + heightFrom(i) <= end && y + heightFrom(i) + closing > end
    if (y + height > end || goesWithTotal) {
      across(y)
      y = nextPage()
    }
    const base = (count: number, line: number) => y + height / 2 + TO_BASELINE + (line - (count - 1) / 2) * LINE_STEP
    frame(y, y + height)
    doc.setDrawColor(ROW_LINE).setLineWidth(0.2).line(LEFT, y + height, RIGHT, y + height)
    write(doc, String(i + 1), orderAt, base(1, 0), { size: TEXT, colour: SOFT, align: 'center' })
    write(doc, shortDate(car.created_at), column.date, base(1, 0), { size: TEXT })
    plate.forEach((text, line) => write(doc, text, column.plate, base(plate.length, line), { size: plateSize, bold: true }))
    job.forEach((text, line) => write(doc, text, column.job, base(job.length, line), { size: TEXT }))
    write(doc, money(car.price), RIGHT - gap, base(1, 0), { size: TEXT, align: 'right' })
    y += height
  })

  // ── The total, in words and figures ──
  doc.setFillColor(SHADE).rect(LEFT, y, RIGHT - LEFT, TOTAL_ROW, 'F')
  across(y)
  across(y + TOTAL_ROW)
  frame(y, y + TOTAL_ROW, [LEFT, price, RIGHT])
  write(doc, bahtText(total), LEFT + 3, y + 6.4, { size: 12 })
  write(doc, `รวม ${cars.length} คัน`, price - 3, y + 6.4, { size: 13, bold: true, align: 'right' })
  write(doc, money(total), RIGHT - gap, y + 6.5, { size: 14, bold: true, align: 'right' })
  y += TOTAL_ROW

  // ── Who made it ──
  const signLine = y + 25
  const signLeft = RIGHT - 62
  const signCentre = (signLeft + RIGHT) / 2
  write(doc, 'ลงชื่อ', signLeft - 2, signLine - 1, { size: 12, align: 'right' })
  write(doc, SHOP.signer, signCentre, signLine - 3, { size: 13, align: 'center' })
  doc.setDrawColor(LINE).setLineWidth(0.25).line(signLeft, signLine, RIGHT, signLine)
  write(doc, 'ผู้ออกบิล', signCentre, signLine + 6, { size: 12, align: 'center' })
  drawStamp(doc, SHOP, signLeft - 32, signLine - 4, 15.5)

  const pages = doc.getNumberOfPages()
  if (pages === 1) return
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    write(doc, `${SHOP.name} ใบแจ้งยอด เลขที่ ${number}`, LEFT, PAGE.height - 11, { size: 10, colour: SOFT })
    write(doc, `หน้า ${page} จาก ${pages}`, RIGHT, PAGE.height - 11, { size: 10, colour: SOFT, align: 'right' })
  }
}

/** The shop, and a box with whose bill it is, for which days and how much. Returns where the table starts */
function drawHead(doc: jsPDF, { cars, customer, number, now, total }: { cars: readonly AppRecord[]; customer: string; number: string; now: Date; total: number }): number {
  write(doc, SHOP.name, CENTRE, 24, { size: 20, bold: true, align: 'center' })
  write(doc, SHOP.address, CENTRE, 31, { size: 12, align: 'center' })
  write(doc, `โทร ${SHOP.phone}`, CENTRE, 37, { size: 12, align: 'center' })
  write(doc, 'ใบแจ้งยอด', CENTRE, 49.5, { size: 18, bold: true, align: 'center' })

  const first = cars[0].created_at
  const last = cars[cars.length - 1].created_at
  const days = toBangkokDay(first) === toBangkokDay(last) ? shortDate(first) : `${shortDate(first)} ถึง ${shortDate(last)}`

  const top = 55
  const step = 6
  const middle = LEFT + 110
  const name = wrap(doc, customer, 82, 13, true)
  const height = 17.6 + name.length * step
  doc.setDrawColor(LINE).setLineWidth(0.25).rect(LEFT, top, RIGHT - LEFT, height, 'S').line(middle, top, middle, top + height)

  const line = (label: string, value: string, x: number, indent: number, row: number, pen: Pen = { size: 12 }) => {
    const base = top + 7 + row * step
    if (label) write(doc, label, x + 3, base, { size: 12, colour: SOFT })
    write(doc, value, x + indent, base, pen)
  }
  const strong: Pen = { size: 13, bold: true }
  name.forEach((text, i) => line(i === 0 ? 'ลูกค้า' : '', text, LEFT, 24, i, strong))
  line('จำนวน', `รถ ${cars.length} คัน`, LEFT, 24, name.length)
  line('ช่วงวันที่', days, LEFT, 24, name.length + 1)
  line('เลขที่', number, middle, 21, 0)
  line('วันที่', longDate(now), middle, 21, 1)
  line('ยอดรวม', `${money(total)} บาท`, middle, 21, 2, strong)
  return top + height + 5
}
