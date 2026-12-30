import { describe, expect, it } from 'vitest'
import {
  EMPTY_EXPENSE,
  EMPTY_INCOME,
  INCOME_FIELDS,
  checkExpense,
  checkIncome,
  expenseRow,
  expenseSavedMessage,
  incomeRow,
  incomeSavedMessage,
  isExpenseDirty,
  isIncomeDirty,
  needsNameWarning,
  nextCarNumber,
  nextIncome,
  problemLines,
  quickPrices,
  recentPriceKey,
  unusualPrice,
  withRecentPrice,
  type IncomeDraft,
} from '../editor'
import { dayKind, formatThousands, thaiDate, toDigits, toMoney } from '@/components/patterns/fields'

const filled: IncomeDraft = { ...EMPTY_INCOME, plate: ' กข 1234 ', carType: 'sedan', brand: 'toyota', price: '150', note: 'ราคา <500 & ส่วนลด' }
const ctx = { day: '2026-10-13', userId: 'u1', email: 'a@b.c', requestId: 'req-1', now: new Date('2026-10-15T03:15:00Z') }

describe('checkIncome (AC-04-2)', () => {
  it('reports every missing required field in screen order', () => {
    const result = checkIncome(EMPTY_INCOME)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.errors).toEqual([
      { id: 'income-plate', label: 'ป้ายทะเบียน', message: 'ใส่ป้ายทะเบียน' },
      { id: 'income-car-type', label: 'ประเภทรถ', message: 'เลือกประเภทรถ' },
      { id: 'income-price', label: 'ราคา', message: 'ใส่ราคา' },
    ])
  })

  it('rejects a 21-character plate and accepts a price of 0 (v1 rule)', () => {
    const long = checkIncome({ ...filled, plate: 'x'.repeat(21) })
    expect(!long.ok && long.errors.map((e) => e.id)).toEqual(['income-plate'])
    expect(checkIncome({ ...filled, price: '0' }).ok).toBe(true)
  })
})

describe('checkExpense (AC-10-2)', () => {
  it('needs an amount above 0 and a title', () => {
    const result = checkExpense({ ...EMPTY_EXPENSE, amount: '0' })
    expect(!result.ok && result.errors.map((e) => [e.id, e.message])).toEqual([
      ['expense-amount', 'จำนวนเงินต้องมากกว่า 0'],
      ['expense-title', 'เลือกหรือพิมพ์รายการ'],
    ])
    expect(checkExpense({ title: 'ค่าน้ำยา', amount: '300', note: '' }).ok).toBe(true)
  })
})

describe('problemLines (the save bar)', () => {
  const lines = (draft: typeof EMPTY_INCOME) => {
    const checked = checkIncome(draft)
    return problemLines(checked.ok ? [] : checked.errors, INCOME_FIELDS, draft)
  }

  it('names what is still empty, in the order of the form', () => {
    expect(lines(EMPTY_INCOME)).toEqual(['ยังขาด ป้ายทะเบียน, ประเภทรถ, ราคา'])
  })

  it('keeps what was filled in wrong apart from what is missing', () => {
    expect(lines({ ...EMPTY_INCOME, plate: 'กข 1234', price: '12.50' })).toEqual(['ยังขาด ประเภทรถ', 'ต้องแก้ ราคา'])
    expect(lines({ ...EMPTY_INCOME, plate: 'กข 1234', carType: 'sedan', price: '200' })).toEqual([])
  })
})

describe('nextCarNumber', () => {
  const car = (seq_number: number | null) => ({ seq_number })

  it('counts on from the highest number of the day, as the database does', () => {
    expect(nextCarNumber([])).toBe(1)
    expect(nextCarNumber([car(3), car(2), car(1)])).toBe(4)
    // One was deleted: its number is not used again
    expect(nextCarNumber([car(5), car(2)])).toBe(6)
  })

  it('leaves a number for every car still on its way', () => {
    expect(nextCarNumber([car(null), car(null), car(3)])).toBe(6)
  })
})

describe('quickPrices', () => {
  it('knows what a wash costs, and offers the last prices used for the rest', () => {
    expect(quickPrices('wash', 'pickup', [999])).toEqual([300, 340])
    expect(quickPrices('wash', 'van', [500])).toEqual([500])
    expect(quickPrices('polish', 'sedan', [1800, 1500])).toEqual([1800, 1500])
    expect(quickPrices('wash', null, [500])).toEqual([])
  })
})

describe('incomeRow', () => {
  it('builds the v1 row shape, upper-cases the plate without spaces (QA DEF-04) and keeps the note as typed (AC-13-1)', () => {
    const checked = checkIncome(filled)
    if (!checked.ok) throw new Error('should pass')
    const row = incomeRow(checked.data, filled, ctx)
    expect(row).toMatchObject({
      type: 'wash',
      plate: 'กข1234',
      price: 150,
      services: ['รถเก๋ง', 'TOYOTA', 'ราคา <500 & ส่วนลด'],
      payment_status: 'paid',
      customer_name: '',
      client_request_id: 'req-1',
      created_by_email: 'a@b.c',
    })
  })

  it('leaves the daily number to the database (S07-33)', () => {
    const checked = checkIncome(filled)
    if (!checked.ok) throw new Error('should pass')
    expect(incomeRow(checked.data, filled, ctx)).not.toHaveProperty('seq_number')
  })

  it('puts the record on the chosen Bangkok day at the current time (AC-11-1)', () => {
    const checked = checkIncome(filled)
    if (!checked.ok) throw new Error('should pass')
    // now = 10:15 Bangkok on the 15th; chosen day = 13th
    expect(incomeRow(checked.data, filled, ctx).created_at).toBe('2026-10-13T03:15:00.000Z')
  })
})

describe('expenseRow', () => {
  it('builds the expense row', () => {
    const checked = checkExpense({ title: ' ค่าน้ำยา ', amount: '300', note: '' })
    if (!checked.ok) throw new Error('should pass')
    expect(expenseRow(checked.data, ctx)).toMatchObject({ title: 'ค่าน้ำยา', amount: 300, note: '', client_request_id: 'req-1' })
  })
})

describe('after saving', () => {
  it('"บันทึกแล้วทำต่อ" clears per-car fields and keeps the rest (AC-05-1)', () => {
    const draft: IncomeDraft = { ...filled, type: 'polish', paymentStatus: 'unpaid', customerName: 'เต็นท์ A' }
    expect(nextIncome(draft)).toEqual({ ...draft, plate: '', price: '', customerName: '', note: '' })
  })

  it('says what was saved', () => {
    expect(incomeSavedMessage({ plate: 'กข 1234', price: 1500 })).toBe('บันทึก กข 1234 ฿1,500 แล้ว')
    expect(expenseSavedMessage({ title: 'ค่าน้ำยา', amount: 300 })).toBe('บันทึกรายจ่าย ค่าน้ำยา ฿300 แล้ว')
  })
})

describe('warnings and drafts', () => {
  it('warns only for unpaid jobs without a name', () => {
    expect(needsNameWarning({ ...filled, paymentStatus: 'unpaid', customerName: '  ' })).toBe(true)
    expect(needsNameWarning({ ...filled, paymentStatus: 'unpaid', customerName: 'เต็นท์ A' })).toBe(false)
    expect(needsNameWarning({ ...filled, paymentStatus: 'paid' })).toBe(false)
  })

  it('treats an untouched form as nothing to restore', () => {
    expect(isIncomeDirty(EMPTY_INCOME)).toBe(false)
    expect(isIncomeDirty({ ...EMPTY_INCOME, plate: 'ก' })).toBe(true)
    expect(isExpenseDirty(EMPTY_EXPENSE)).toBe(false)
    expect(isExpenseDirty({ ...EMPTY_EXPENSE, amount: '5' })).toBe(true)
  })
})

describe('decimal prices (QA DEF-01)', () => {
  it('accepts whole baht written with decimals and refuses satang', () => {
    const whole = checkIncome({ ...filled, price: '1500.00' })
    expect(whole.ok && whole.data.price).toBe(1500)
    const satang = checkIncome({ ...filled, price: '250.50' })
    expect(!satang.ok && satang.errors).toEqual([{ id: 'income-price', label: 'ราคา', message: 'ใส่เป็นบาทเต็ม ไม่มีสตางค์' }])
    const expense = checkExpense({ title: 'ค่าน้ำมัน', amount: '99.00', note: '' })
    expect(expense.ok && expense.data.amount).toBe(99)
  })
})

describe('unusualPrice (QA DEF-05)', () => {
  it('asks about ฿0 and anything above ฿20,000', () => {
    expect(unusualPrice(0)).toBe('zero')
    expect(unusualPrice(1)).toBeNull()
    expect(unusualPrice(20_000)).toBeNull()
    expect(unusualPrice(20_001)).toBe('high')
    expect(unusualPrice(150_000)).toBe('high')
  })
})

describe('withRecentPrice (QA SUG-01)', () => {
  it('keeps the last three prices per job and car type, newest first, without repeats or ฿0', () => {
    const key = recentPriceKey('wash', 'sedan')
    expect(key).toBe('wash:sedan')
    expect(recentPriceKey('polish', null)).toBe('polish:')
    let prices = withRecentPrice({}, key, 200)
    prices = withRecentPrice(prices, key, 240)
    prices = withRecentPrice(prices, key, 200)
    expect(prices[key]).toEqual([200, 240])
    prices = withRecentPrice(withRecentPrice(prices, key, 260), key, 300)
    expect(prices[key]).toEqual([300, 260, 200])
    expect(withRecentPrice(prices, key, 0)).toBe(prices)
    expect(withRecentPrice(prices, 'wash:suv', 300)['wash:suv']).toEqual([300])
  })
})

describe('field helpers', () => {
  it('keeps digits only and formats thousands', () => {
    expect(toDigits('1,5a00')).toBe('1500')
    expect(toDigits('007')).toBe('7')
    expect(toDigits('0')).toBe('0')
    expect(formatThousands('1500000')).toBe('1,500,000')
    expect(formatThousands('')).toBe('')
  })

  it('keeps a typed decimal point, so "1500.00" never becomes 150000 (QA DEF-01)', () => {
    expect(toMoney('1500.00')).toBe('1500.00')
    expect(toMoney('1,500.00')).toBe('1500.00')
    expect(toMoney('250.50')).toBe('250.50')
    expect(toMoney('1500.')).toBe('1500.')
    expect(toMoney('.5')).toBe('0.5')
    expect(toMoney('1.2.3')).toBe('1.23')
    expect(toMoney('1.239')).toBe('1.23')
    expect(toMoney('ab-50')).toBe('50')
    expect(toMoney('1234567890')).toBe('123456789')
    expect(formatThousands('1500.00')).toBe('1,500')
    expect(formatThousands('250.5')).toBe('250.5')
  })

  it('tells today, past and future days apart and shows the Thai date', () => {
    expect(dayKind('2026-10-15', '2026-10-15')).toBe('today')
    expect(dayKind('2026-10-13', '2026-10-15')).toBe('past')
    expect(dayKind('2026-10-16', '2026-10-15')).toBe('future')
    expect(thaiDate('2026-10-14')).toBe('14 ต.ค. 2569')
  })
})
