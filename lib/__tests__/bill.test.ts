import { readFileSync } from 'node:fs'
import path from 'node:path'
import { jsPDF } from 'jspdf'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const saved = vi.hoisted(() => ({ saveAs: vi.fn() }))
vi.mock('file-saver', () => saved)
vi.mock('@/lib/shop', () => ({ SHOP: { name: 'ร้านตัวอย่าง', address: 'ที่อยู่ตัวอย่าง', phone: '080-000-0000', signer: 'ผู้ลงชื่อ ตัวอย่าง' } }))

import { bahtText } from '@/lib/bill/baht-text'
import { drawBill } from '@/lib/bill/draw'
import { makeBill, sendBill } from '@/lib/bill'
import { billNumber, keepBillNumber } from '@/lib/bill/number'
import { FONT_FILES, loadFonts, widthOf, wrap } from '@/lib/bill/paper'
import { letters, MARKS, markCode, PLACES, placeMarks } from '@/lib/bill/thai'
import type { Record as AppRecord } from '@/types'

const NOW = new Date('2026-12-30T07:35:00Z')

const car = (i: number, over: Partial<AppRecord> = {}): AppRecord => ({
  id: String(i),
  created_at: new Date(Date.UTC(2026, 10, 1 + i, 3)).toISOString(),
  type: i % 4 === 2 ? 'polish' : 'wash',
  plate: `กข${1000 + i}`,
  services: ['รถเก๋ง', 'TOYOTA', ''],
  price: 200 + i,
  seq_number: i,
  payment_status: 'unpaid',
  job_status: 'done',
  ...over,
})
const cars = (n: number) => Array.from({ length: n }, (_, i) => car(i))

interface Written {
  page: number
  text: string
  x: number
  y: number
  align: string
}

const fontFile = (url: string) => {
  const bytes = readFileSync(path.resolve('public', `.${url}`))
  return new Response(new Uint8Array(bytes))
}

/** Every text as it was written, with the page and the place */
async function draw(items: AppRecord[], customer = 'เต็นท์ A') {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  await loadFonts(doc)
  const written: Written[] = []
  const text = doc.text.bind(doc)
  doc.text = ((value: string, x: number, y: number, options: { align?: string }) => {
    written.push({ page: doc.getCurrentPageInfo().pageNumber, text: value, x, y, align: options.align ?? 'left' })
    return text(value, x, y, options as Parameters<typeof text>[3])
  }) as typeof doc.text
  drawBill(doc, { items, customer, number: '691230-1435', now: NOW })
  const pages = doc.getNumberOfPages()
  return { doc, pages, written, has: (value: string, page?: number) => written.filter((w) => w.text === placeMarks(value) && (page === undefined || w.page === page)).length }
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async (url: string) => fontFile(url)))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  saved.saveAs.mockReset()
})

describe('the bill (ใบแจ้งยอด)', () => {
  it('says who, when, for which days and how much', async () => {
    const { has, pages } = await draw(cars(3), 'เต็นท์ A')
    expect(pages).toBe(1)
    for (const text of ['ร้านตัวอย่าง', 'โทร 080-000-0000', 'ใบแจ้งยอด', 'เต็นท์ A', 'รถ 3 คัน', '1 พ.ย. 2569 ถึง 3 พ.ย. 2569', '691230-1435', '30 ธันวาคม 2569', '603.00 บาท', 'รวม 3 คัน', '603.00', 'หกร้อยสามบาทถ้วน', 'ผู้ลงชื่อ ตัวอย่าง', 'ผู้ออกบิล']) {
      expect(has(text), text).toBe(1)
    }
    // It is asked for before paying: not a cash bill, and nobody has received anything yet
    expect(has('บิลเงินสด') + has('ผู้รับเงิน')).toBe(0)
  })

  it('has a row for every car, oldest first, and keeps the shop\'s own notes to itself', async () => {
    const { has, written } = await draw([
      car(5, { plate: 'ฒบ4410', type: 'polish', price: 2500, services: ['SUV / MPV', 'HONDA', 'ลูกค้าต่อราคา'] }),
      car(1, { plate: 'กฬ-908', services: ['รถกระบะ', '-', '-'] }),
    ])
    expect(has('กฬ 908') + has('ฒบ 4410')).toBe(2)
    expect(has('ล้างรถ รถกระบะ') + has('ขัดสี SUV / MPV HONDA')).toBe(2)
    expect(has('6 พ.ย. 2569') + has('2,500.00')).toBe(2)
    expect(written.findIndex((w) => w.text === 'กฬ 908')).toBeLessThan(written.findIndex((w) => w.text === 'ฒบ 4410'))
    expect(written.some((w) => w.text.includes(placeMarks('ต่อราคา')))).toBe(false)
  })

  // The bill before this one had a single page: from about 20 cars the total was not on it
  it('puts every car, the total and the signature on paper however many cars there are', async () => {
    for (const n of [1, 2, 15, 16, 17, 20, 21, 22, 23, 43, 44, 45, 46, 60, 120]) {
      const { doc, pages, written, has } = await draw(cars(n))
      const total = cars(n).reduce((sum, c) => sum + c.price, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })
      for (let i = 0; i < n; i++) expect(has(`กข ${1000 + i}`), `${n} cars, car ${i + 1}`).toBe(1)
      // Together on the last page, with at least one car above them
      expect(has(`รวม ${n} คัน`, pages), `${n} cars`).toBe(1)
      expect(has(total, pages), `${n} cars`).toBeGreaterThanOrEqual(1)
      expect(has('ผู้ออกบิล', pages), `${n} cars`).toBe(1)
      expect(has(`กข ${1000 + n - 1}`, pages), `${n} cars`).toBe(1)
      if (pages > 1) {
        for (let page = 1; page <= pages; page++) {
          expect(has(`หน้า ${page} จาก ${pages}`, page)).toBe(1)
          expect(has('ทะเบียน', page)).toBe(1)
        }
      }
      // Nothing under the page number or past the edges of the paper
      const pageNumber = 286
      for (const w of written) {
        expect(w.y, w.text).toBeLessThanOrEqual(pageNumber)
        expect(w.x, w.text).toBeGreaterThanOrEqual(16)
        expect(w.x, w.text).toBeLessThanOrEqual(194)
      }
      if (pages > 1) expect(written.filter((w) => w.y > 279 && w.y < pageNumber)).toEqual([])
      expect(doc.getNumberOfPages()).toBe(pages)
    }
  }, 60_000)

  it('wraps what is long and cuts nothing', async () => {
    const customer = 'บริษัท ตัวอย่างยนตรกิจรุ่งเรืองทรัพย์ทวีคูณ จำกัด (มหาชน) สาขาตัวอย่างที่ 2'
    const { written, doc } = await draw([car(1, { plate: 'ป้ายแดง ก 1234 กรุงเทพมหานคร', services: ['มอเตอร์ไซค์', 'ROYAL ENFIELD INTERCEPTOR LIMITED EDITION', ''], price: 1_250_000 })], customer)
    const all = written.map((w) => w.text).join(' ')
    for (const word of [...customer.split(' '), 'กรุงเทพมหานคร', 'INTERCEPTOR', 'EDITION']) expect(all).toContain(placeMarks(word))
    expect(wrap(doc, 'กรุงเทพมหานคร', 12, 12).join('')).toBe('กรุงเทพมหานคร')
    for (const line of wrap(doc, customer, 82, 13, true)) expect(widthOf(doc, line, 13, true)).toBeLessThanOrEqual(82)
  })
})

describe('Thai marks on the bill', () => {
  it('moves a tone up over a vowel, and marks aside on tall consonants', () => {
    expect(placeMarks('ที่')).toBe(`ท${markCode(0, 'ี่')}`)
    expect(placeMarks('ป้าย')).toBe(`ป${markCode(4, '้')}าย`)
    expect(placeMarks('น้ำ')).toBe(`น${markCode(3, 'ํ้')}า`)
    expect(placeMarks('ผู้')).toBe(`ผ${markCode(0, 'ู')}${markCode(0, '้')}`)
    expect(placeMarks('ทะเบียน 1234 ABC')).toBe(`ทะเบ${markCode(0, 'ี')}ยน 1234 ABC`)
    // A name pasted from a chat may bring signs nobody sees
    expect(placeMarks('เต็นท์\u200B A')).toBe(placeMarks('เต็นท์ A'))
    // Two tones on one letter is a slip of the hand: as typed
    expect(placeMarks('ก่้')).toBe('ก่้')
  })

  it('never writes a code the fonts do not have', async () => {
    const doc = new jsPDF()
    await loadFonts(doc)
    const samples = PLACES.flatMap((letterList) => [letterList[0] ?? 'ก']).flatMap((base) => MARKS.map((marks) => base + marks))
    const text = placeMarks([...samples, 'ญุ', 'ฐู', 'ที่ไหน', 'มอเตอร์ไซค์', 'ค่ำ', '฿', '–'].join(' '))
    for (const { style } of FONT_FILES) {
      const { metadata } = (doc.setFont('Bill', style).internal as unknown as { getFont: () => { metadata: { characterToGlyph: (code: number) => number } } }).getFont()
      for (const letter of text) expect(metadata.characterToGlyph(letter.charCodeAt(0)), `${style} U+${letter.charCodeAt(0).toString(16)}`).toBeGreaterThan(0)
    }
  })

  it('takes a text apart with its marks still on their letters', () => {
    expect(letters('ปั๊มน้ำ')).toEqual(['ปั๊', 'ม', 'น้ำ'])
  })
})

describe('the amount in words', () => {
  it.each([
    [0, 'ศูนย์บาทถ้วน'],
    [1, 'หนึ่งบาทถ้วน'],
    [10, 'สิบบาทถ้วน'],
    [11, 'สิบเอ็ดบาทถ้วน'],
    [21, 'ยี่สิบเอ็ดบาทถ้วน'],
    [101, 'หนึ่งร้อยเอ็ดบาทถ้วน'],
    [2960, 'สองพันเก้าร้อยหกสิบบาทถ้วน'],
    [23100, 'สองหมื่นสามพันหนึ่งร้อยบาทถ้วน'],
    [1_000_000, 'หนึ่งล้านบาทถ้วน'],
    [12_500_021, 'สิบสองล้านห้าแสนยี่สิบเอ็ดบาทถ้วน'],
  ])('%i', (amount, words) => {
    expect(bahtText(amount)).toBe(words)
  })
})

describe('the number of a bill', () => {
  it('is the day and the time in Bangkok, and one more in the same minute', () => {
    expect(billNumber(NOW)).toBe('691230-1435')
    keepBillNumber('691230-1435')
    expect(billNumber(NOW)).toBe('691230-1435-2')
    keepBillNumber('691230-1435-2')
    expect(billNumber(NOW)).toBe('691230-1435-3')
    expect(billNumber(new Date('2026-12-30T07:36:00Z'))).toBe('691230-1436')
    // Midnight in Bangkok is still the day before in UTC
    expect(billNumber(new Date('2026-12-30T17:05:00Z'))).toBe('691231-0005')
  })

  it('leaves the count of older versions alone, for a rollback', async () => {
    localStorage.setItem('last_bill_number', '41')
    await makeBill(cars(1), 'เต็นท์ A')
    expect(localStorage.getItem('last_bill_number')).toBe('41')
  })

  it('is not used up by a bill that failed', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })))
    await expect(makeBill(cars(1), 'เต็นท์ A')).rejects.toThrow('404')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => fontFile(url)))
    expect((await makeBill(cars(1), 'เต็นท์ A')).name).toBe('ใบแจ้งยอด_เต็นท์ A_691230-1435.pdf')
    expect((await makeBill(cars(1), 'A/B: เต็นท์?')).name).toBe('ใบแจ้งยอด_A B เต็นท์_691230-1435-2.pdf')
  })
})

describe('sending the bill', () => {
  const file = new File(['%PDF'], 'bill.pdf', { type: 'application/pdf' })
  const device = ({ touch, share }: { touch: boolean; share?: () => Promise<void> }) => {
    vi.stubGlobal('matchMedia', () => ({ matches: touch }))
    vi.stubGlobal('navigator', share ? { canShare: () => true, share } : {})
  }

  it('opens the share sheet on a phone and downloads nothing', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    device({ touch: true, share })
    expect(await sendBill(file)).toBe('shared')
    expect(share).toHaveBeenCalledWith({ files: [file] })
    expect(saved.saveAs).not.toHaveBeenCalled()
  })

  it('says when the share sheet was closed', async () => {
    device({ touch: true, share: () => Promise.reject(new DOMException('', 'AbortError')) })
    expect(await sendBill(file)).toBe('closed')
    expect(saved.saveAs).not.toHaveBeenCalled()
  })

  it('downloads on a computer, where nothing can be shared, and when the phone refuses', async () => {
    device({ touch: false, share: vi.fn() })
    expect(await sendBill(file)).toBe('saved')
    device({ touch: true })
    expect(await sendBill(file)).toBe('saved')
    device({ touch: true, share: () => Promise.reject(new DOMException('', 'NotAllowedError')) })
    expect(await sendBill(file)).toBe('saved')
    expect(saved.saveAs).toHaveBeenCalledTimes(3)
    expect(saved.saveAs).toHaveBeenCalledWith(file, 'bill.pdf')
  })
})
