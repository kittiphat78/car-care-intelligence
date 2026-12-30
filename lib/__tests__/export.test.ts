import { beforeEach, describe, it, expect, vi } from 'vitest'
import ExcelJS, { type CellFormulaValue, type Worksheet } from 'exceljs'
import type { Expense, Record as AppRecord } from '@/types'

const saved = vi.hoisted(() => ({ blob: null as Blob | null, name: '' }))
vi.mock('file-saver', () => ({ saveAs: (blob: Blob, name: string) => { saved.blob = blob; saved.name = name } }))
vi.mock('@/lib/shop', () => ({ SHOP: { name: 'ร้านตัวอย่าง', address: 'ที่อยู่ตัวอย่าง', phone: '080-000-0000' } }))

import { exportToExcel, type ExportMode, type MonthRef } from '@/lib/export'

const record = (over: Partial<AppRecord>): AppRecord => ({
  id: 'r1', created_at: '2026-10-14T03:00:00+00:00', type: 'wash', plate: 'กข 1234', services: ['รถเก๋ง', 'HONDA', ''],
  price: 250, seq_number: 1, payment_status: 'paid', job_status: 'done', customer_name: '', ...over,
})
const expense = (over: Partial<Expense>): Expense => ({ id: 'e1', created_at: '2026-10-14T05:00:00+00:00', title: 'น้ำยา', amount: 100, note: null, ...over })

const OCT: MonthRef = { year: 2026, month: 10 }

async function book(mode: ExportMode, records: AppRecord[], expenses: Expense[], from = OCT, to = OCT) {
  expect(await exportToExcel({ records, expenses }, { mode, from, to, fileName: 'test' })).toBe(true)
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await saved.blob!.arrayBuffer())
  return (name: string) => wb.getWorksheet(name)!
}

/** What a cell shows: the text, the number, or the saved result of its formula */
function shown(ws: Worksheet, at: string) {
  const { value } = ws.getCell(at)
  // Excel leaves out a result of 0 when the file is read back
  return value && typeof value === 'object' && 'formula' in value ? ((value as CellFormulaValue).result ?? 0) : value
}
const rowOf = (ws: Worksheet, row: number, columns: string) => [...columns].map((c) => shown(ws, `${c}${row}`))
const cells = (ws: Worksheet) => {
  const values: unknown[] = []
  ws.eachRow((row) => row.eachCell((c) => values.push(c.value)))
  return values
}
const day = (d: string) => new Date(`${d}T00:00:00Z`)

beforeEach(() => {
  saved.blob = null
  saved.name = ''
  vi.useFakeTimers({ now: new Date('2026-10-20T03:00:00Z'), toFake: ['Date'] })
  return () => vi.useRealTimers()
})

describe('exportToExcel', () => {
  it('makes no file without any rows', async () => {
    expect(await exportToExcel({ records: [], expenses: [] }, { mode: 'bank', from: OCT, to: OCT, fileName: 'test' })).toBe(false)
    expect(saved.blob).toBeNull()
  })

  it.each(['bank', 'internal'] as const)('writes typed text as text, never as a formula (%s)', async (mode) => {
    const sheet = await book(
      mode,
      [record({ plate: '=HYPERLINK("http://x")', customer_name: '+cmd', payment_status: 'unpaid', services: ['รถเก๋ง', '', '-2+3'] })],
      [expense({ title: '=1+1', note: '@x' })],
    )
    expect(saved.name).toBe('test.xlsx')
    const income = cells(sheet('รายรับ'))
    expect(income).toContain(`'=HYPERLINK("http://x")`)
    expect(income).toContain(`'+cmd`)
    expect(income).toContain(`'-2+3`)
    const spent = cells(sheet('รายจ่าย'))
    expect(spent).toContain(`'=1+1`)
    expect(spent).toContain(`'@x`)
    // The only formulas in the lists are their totals
    const formulas = [...income, ...spent].flatMap((v) => (v && typeof v === 'object' && 'formula' in v ? [String(v.formula)] : []))
    expect(new Set(formulas.map((f) => f.split('(')[0]))).toEqual(new Set([mode === 'bank' ? 'SUM' : 'SUBTOTAL']))
    if (mode === 'internal') {
      expect(cells(sheet('ลูกค้า'))).toContain(`'+cmd`)
      expect(cells(sheet('ค้างชำระ'))).toEqual(expect.arrayContaining([`'+cmd`, `'=HYPERLINK("http://x")`]))
    }
  })

  it('bank: a page with the totals, then every row, in calendar days of the shop', async () => {
    const sheet = await book(
      'bank',
      [
        // 1 Oct 00:30 in Bangkok is still 30 Sep in UTC
        record({ created_at: '2026-09-30T17:30:00+00:00', plate: '1กข1234', customer_name: 'เต็นท์ ก' }),
        record({ type: 'polish', price: 2500, payment_status: 'unpaid', services: ['SUV / MPV', '', 'นัดรับเย็น'] }),
      ],
      [expense({ amount: 300 })],
    )
    const page = sheet('ใบสรุป')
    expect(shown(page, 'A1')).toBe('ร้านตัวอย่าง')
    expect(shown(page, 'E2')).toBe('ตุลาคม 2569')
    expect(shown(page, 'E3')).toBe('ออกเอกสารวันที่ 20 ตุลาคม 2569')
    expect([shown(page, 'G7'), shown(page, 'E8'), shown(page, 'E9'), shown(page, 'G10'), shown(page, 'G11')]).toEqual([2750, 250, 2500, 300, 2450])
    // One month is shown day by day
    expect(rowOf(page, 16, 'ABCDEFG')).toEqual([day('2026-10-01'), 1, 0, 250, 0, 0, 250])
    expect(rowOf(page, 17, 'ABCDEFG')).toEqual([day('2026-10-14'), 0, 1, 2500, 2500, 300, 2200])
    expect(rowOf(page, 18, 'ABCDEFG')).toEqual(['รวม', 1, 1, 2750, 2500, 300, 2450])
    expect(cells(page)).toContain('เดือนตุลาคมนับถึงวันที่ 20')
    expect(rowOf(sheet('รายรับ'), 5, 'ABCDEFGHIJ')).toEqual([1, day('2026-10-01'), '1กข 1234', 'ล้างรถ', 'รถเก๋ง', 'HONDA', 'เต็นท์ ก', null, 'ชำระแล้ว', 250])
    expect(rowOf(sheet('รายรับ'), 6, 'ABCDEFGHIJ')).toEqual([2, day('2026-10-14'), 'กข 1234', 'ขัดสี', 'SUV / MPV', null, null, 'นัดรับเย็น', 'ค้างชำระ', 2500])
    expect(shown(sheet('รายรับ'), 'J7')).toBe(2750)
    expect(page.pageSetup).toMatchObject({ paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1 })
  })

  it('internal: every month up to the last one, each against the one before, and the customers add up', async () => {
    const sheet = await book(
      'internal',
      [
        record({ created_at: '2026-07-03T03:00:00Z', price: 1000, customer_name: 'เต็นท์ ก' }),
        record({ created_at: '2026-10-02T03:00:00Z', price: 300, customer_name: ' เต็นท์ ก ', payment_status: 'unpaid' }),
        record({ created_at: '2026-10-05T03:00:00Z', price: 200, type: 'polish', customer_name: 'เต็นท์ ก', payment_status: 'unpaid' }),
        record({ created_at: '2026-10-19T03:00:00Z', price: 700 }),
        record({ created_at: '2026-10-19T04:00:00Z', price: 50, customer_name: 'ลูกค้าทั่วไป', payment_status: 'unpaid' }),
      ],
      [expense({ created_at: '2026-08-10T03:00:00Z', amount: 400 })],
      { year: 2026, month: 1 },
    )
    const page = sheet('สรุป')
    expect(shown(page, 'B2')).toBe('มกราคม - ตุลาคม 2569')
    expect([shown(page, 'B8'), shown(page, 'G7'), shown(page, 'G8'), shown(page, 'G9'), shown(page, 'G10')]).toEqual([1850, 2250, 1700, 550, 400])
    // Month, income, expenses, profit, change, %, washes, polishes. September had nothing and is there
    expect(rowOf(page, 15, 'BCEFGHIK')).toEqual([day('2026-07-01'), 1000, 0, 1000, '-', '-', 1, 0])
    expect(rowOf(page, 16, 'BCEFGHIK')).toEqual([day('2026-08-01'), 0, 400, -400, -1400, -1.4, 0, 0])
    expect(rowOf(page, 17, 'BCEFGHIK')).toEqual([day('2026-09-01'), 0, 0, 0, 400, 1, 0, 0])
    expect(rowOf(page, 18, 'BCEFGHIK')).toEqual([day('2026-10-01'), 1250, 0, 1250, 1250, '-', 3, 1])
    expect(shown(page, 'B19')).toBe('รวม')

    // Name, total, share, cars, then July to October. Cars without a name come last, as one customer
    const customers = sheet('ลูกค้า')
    expect(rowOf(customers, 5, 'ABDEFGH')).toEqual(['เต็นท์ ก', 1500, 3, 1000, 0, 0, 500])
    expect(rowOf(customers, 6, 'ABDEFGH')).toEqual(['ลูกค้าทั่วไป', 750, 2, 0, 0, 0, 750])
    expect(rowOf(customers, 7, 'ABCDEFGH')).toEqual(['รวม', 2250, 1, 5, 1000, 0, 0, 1250])

    // Who owes: the customer with the days since the oldest car, then the cars
    const debts = sheet('ค้างชำระ')
    expect(rowOf(debts, 5, 'ABDE')).toEqual(['เต็นท์ ก', '2 คัน', 18, 500])
    expect(rowOf(debts, 6, 'ABCDE')).toEqual(['กข 1234', 'ล้างรถ', day('2026-10-02'), 18, 300])
    expect(rowOf(debts, 7, 'ABCDE')).toEqual(['กข 1234', 'ขัดสี', day('2026-10-05'), 15, 200])
    expect(shown(debts, 'E10')).toBe(550)
    // The total on a list follows its filter buttons
    expect(sheet('รายรับ').autoFilter).toBeTruthy()
    expect((sheet('รายรับ').getCell('J2').value as CellFormulaValue).formula).toBe('SUBTOTAL(109,J5:J9)')
  })

  it('says so where there is nothing: no income, no debts', async () => {
    const onlySpent = await book('internal', [], [expense({})])
    expect(shown(onlySpent('สรุป'), 'B8')).toBe(-100)
    expect(shown(onlySpent('สรุป'), 'B10')).toBe('จ่ายมากกว่ารับ')
    expect(shown(onlySpent('ลูกค้า'), 'A5')).toBe('ไม่มีรายรับในช่วงนี้')
    expect(shown(onlySpent('ค้างชำระ'), 'A5')).toBe('ไม่มีลูกค้าค้างชำระในช่วงนี้')
    expect(shown(onlySpent('รายรับ'), 'A5')).toBe('ไม่มีรายการในช่วงนี้')
    const noneSpent = await book('bank', [record({})], [])
    expect(shown(noneSpent('ใบสรุป'), 'G10')).toBe(0)
    expect(shown(noneSpent('รายจ่าย'), 'A5')).toBe('ไม่มีรายการในช่วงนี้')
  })
})
