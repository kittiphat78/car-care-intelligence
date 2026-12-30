import type { jsPDF } from 'jspdf'
import { letters, placeMarks } from './thai'

// Writing on the page: sizes in points, everything else in millimetres.

const FONT = 'Bill'
export const FONT_FILES = [
  { file: 'bill-regular.ttf', style: 'normal' },
  { file: 'bill-semibold.ttf', style: 'bold' },
] as const

export const INK = '#17211B'

export interface Pen {
  size: number
  bold?: boolean
  colour?: string
  align?: 'left' | 'center' | 'right'
}

export async function loadFonts(doc: jsPDF): Promise<void> {
  const files = await Promise.all(
    FONT_FILES.map(async ({ file, style }) => {
      const response = await fetch(`/fonts/${file}`)
      if (!response.ok) throw new Error(`Bill font ${file}: ${response.status}`)
      return { file, style, bytes: new Uint8Array(await response.arrayBuffer()) }
    }),
  )
  for (const { file, style, bytes } of files) {
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    doc.addFileToVFS(file, btoa(binary))
    doc.addFont(file, FONT, style)
  }
}

export function write(doc: jsPDF, text: string, x: number, y: number, { size, bold = false, colour = INK, align = 'left' }: Pen, angle?: number): void {
  doc.setFont(FONT, bold ? 'bold' : 'normal').setFontSize(size).setTextColor(colour)
  doc.text(placeMarks(text), x, y, { align, angle })
}

export function widthOf(doc: jsPDF, text: string, size: number, bold = false): number {
  return doc.setFont(FONT, bold ? 'bold' : 'normal').setFontSize(size).getTextWidth(placeMarks(text))
}

/** Breaks at spaces, and inside a word only when the word alone is longer than the line */
export function wrap(doc: jsPDF, text: string, max: number, size: number, bold = false): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.trim().split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word
    if (widthOf(doc, longer, size, bold) <= max) {
      line = longer
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const letter of letters(word)) {
      if (line && widthOf(doc, line + letter, size, bold) > max) {
        lines.push(line)
        line = ''
      }
      line += letter
    }
  }
  return [...lines, line]
}
