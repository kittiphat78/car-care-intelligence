// A PDF puts letters where the font says and never moves Thai vowels and tone marks, so ที่ or
// ป้าย would come out with marks on top of each other. The bill's fonts hold the marks of every
// consonant ready in place under private codes, and this swaps the marks in a text for those
// codes. scripts/make-bill-fonts.py makes the fonts; its lists and codes must match these.

const UPPER = 'ัิีึื็ํ'
const TONES = '่้๊๋์'
const LOWER = 'ฺุู'
/** One mark or two, in the order the fonts hold them */
export const MARKS: readonly string[] = [...UPPER, ...TONES, ...[...UPPER].flatMap((vowel) => [...TONES].map((tone) => vowel + tone)), ...LOWER]

const FIRST_CODE = 0xe000
const CODES_PER_PLACE = 0x40
/** Consonants whose marks stand further left or right than on the others (place 0) */
export const PLACES: readonly string[] = ['', 'ธ', 'ชซษ', 'ฉณนห', 'ปฝฟ']
const TALL = PLACES.length - 1

/** ญ and ฐ lose the part below the line when a vowel stands there */
const CUT: Readonly<Record<string, string>> = { 'ญ': '\uE200', 'ฐ': '\uE201' }
/** ไ, ใ and โ reach as high as the marks do: some room before them, and more after ์ */
const GAP = '\uE210'
const WIDE_GAP = '\uE211'

/** Signs without a shape that come along with a pasted name; the PDF would draw a box */
const UNSEEN = /[\u200B-\u200F\u2060\uFEFF]/g

const CLUSTER = /([ก-ฮ])([\u0E31\u0E34-\u0E3A\u0E47-\u0E4D]+)(ำ?)([ไใโ]?)/g

export function markCode(place: number, marks: string): string {
  return String.fromCharCode(FIRST_CODE + place * CODES_PER_PLACE + MARKS.indexOf(marks))
}

/** The text with its marks in place, for writing and measuring in the PDF */
export function placeMarks(text: string): string {
  return text.replace(UNSEEN, '').normalize('NFC').replace(CLUSTER, (all: string, base: string, marks: string, am: string, next: string) => {
    const pick = (from: string) => [...marks].filter((mark) => from.includes(mark))
    const lower = pick(LOWER)
    const upper = am ? ['ํ'] : pick(UPPER)
    const tone = pick(TONES)
    // Two vowels or two tones on one consonant is a slip of the hand: leave it as typed
    if (lower.length > 1 || upper.length > 1 || tone.length > 1) return all
    const place = Math.max(0, PLACES.findIndex((letters) => letters.includes(base) && letters !== ''))
    const over = [...upper, ...tone].join('')
    const gap = next && over && !am && place !== TALL ? (over === '์' ? WIDE_GAP : GAP) : ''
    return [
      lower.length ? (CUT[base] ?? base) + markCode(place, lower[0]) : base,
      over && markCode(place, over),
      am && 'า',
      gap,
      next,
    ].join('')
  })
}

/** The text one step of the pen at a time: each letter with everything over and under it */
export function letters(text: string): string[] {
  return text.match(/[^\u0E31\u0E34-\u0E3A\u0E47-\u0E4E][\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]*ำ?/gu) ?? []
}
