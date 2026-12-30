// Excel does not size columns or wrapped rows by itself in a file made by code, so the width of
// a text is worked out here: Leelawadee UI, in thousandths of an em.

const WIDTH: Record<string, number> = {
  ' ': 274, ',': 217, '.': 217,
  ข: 603, ฆ: 619, ง: 388, จ: 509, ฉ: 619, ฌ: 831, ญ: 825, ฐ: 487, ฑ: 679, ฒ: 849, ณ: 892, พ: 667, ฟ: 667, ภ: 598, ร: 429, ว: 455, ฬ: 669,
  ะ: 342, า: 455, ำ: 455, เ: 266, แ: 483, โ: 409, ใ: 391, ไ: 399, ๆ: 444,
}
/** Vowels and tone marks above or below a letter take no width */
const MARK = /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/

function widthOf(char: string): number {
  if (MARK.test(char)) return 0
  return WIDTH[char] ?? (/[0-9]/.test(char) ? 539 : /[A-Z]/.test(char) ? 640 : /[a-z]/.test(char) ? 540 : 570)
}

/** Pixels a text takes at a size in points */
export function textWidth(text: string | number, size: number, bold = false): number {
  let total = 0
  for (const char of String(text)) total += widthOf(char)
  return (total / 1000) * ((size * 4) / 3) * (bold ? 1.09 : 1)
}

/** Pixels to the unit Excel measures columns in */
export const columnWidth = (pixels: number): number => Math.round((pixels / 7) * 10) / 10
