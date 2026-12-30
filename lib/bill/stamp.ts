import type { jsPDF } from 'jspdf'
import { widthOf, write } from './paper'
import { letters } from './thai'

const GREEN = '#14402F'

/** The shop's stamp: its name around the top, its phone number around the foot */
export function drawStamp(doc: jsPDF, { name, phone }: { name: string; phone: string }, x: number, y: number, radius: number): void {
  const inner = radius - 6.6
  doc.setDrawColor(GREEN)
  doc.setLineWidth(0.8).circle(x, y, radius, 'S')
  doc.setLineWidth(0.25).circle(x, y, radius - 1.4, 'S').circle(x, y, inner, 'S')

  /** Letter by letter along the ring; at the foot the letters stand the other way up */
  const around = (text: string, size: number, foot: boolean) => {
    const ring = foot ? radius - 2.9 : radius - 5.3
    const parts = letters(text).map((letter) => ({ letter, width: widthOf(doc, letter, size, true) }))
    const space = 0.15
    let at = -parts.reduce((sum, { width }) => sum + width + space, 0) / 2
    for (const { letter, width } of parts) {
      const turn = (at + width / 2) / ring
      at += width + space
      const lean = foot ? -turn : turn
      const middleX = x + ring * Math.sin(turn)
      const middleY = y + (foot ? 1 : -1) * ring * Math.cos(turn)
      write(doc, letter, middleX - (width / 2) * Math.cos(lean), middleY - (width / 2) * Math.sin(lean), { size, bold: true, colour: GREEN }, (-lean * 180) / Math.PI)
    }
  }
  // A longer name gets smaller letters, so it never runs into the phone number
  let size = 10.5
  while (size > 6 && widthOf(doc, name, size, true) > 2.8 * (radius - 5.3)) size -= 0.5
  around(name, size, false)
  around(phone, 8, true)

  const middle = { size: 11, bold: true, colour: GREEN, align: 'center' } as const
  write(doc, 'CAR', x, y - 0.4, middle)
  write(doc, 'CARE', x, y + 4, middle)
}
