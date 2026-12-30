import { bangkokParts } from '@/lib/time/bangkok'

/** Not `last_bill_number`: v2.4.1 and older still count on with that one after a rollback */
const LAST_KEY = 'last_bill_code'

const two = (n: number) => String(n).padStart(2, '0')

function last(): string | null {
  try {
    return localStorage.getItem(LAST_KEY)
  } catch {
    return null
  }
}

/**
 * The number of a bill is when it was made (691230-1435: 30 Dec 2569, 14:35), so a phone and
 * a computer do not hand out the same one. A second bill in the same minute gets "-2".
 */
export function billNumber(now: Date): string {
  const { year, month, day, hour, minute } = bangkokParts(now)
  const number = `${two((year + 543) % 100)}${two(month)}${two(day)}-${two(hour)}${two(minute)}`
  const before = last()
  if (before === number) return `${number}-2`
  return before?.startsWith(`${number}-`) ? `${number}-${Number(before.slice(number.length + 1)) + 1}` : number
}

/** Only once the file is there: a bill that failed uses up no number */
export function keepBillNumber(number: string): void {
  try {
    localStorage.setItem(LAST_KEY, number)
  } catch {
    // Storage is full or off: the next bill in this minute gets the same number
  }
}
