import { jsPDF } from 'jspdf'
import type { Record as AppRecord } from '@/types'
import { drawBill } from './draw'
import { billNumber, keepBillNumber } from './number'
import { loadFonts } from './paper'

export { saveBill, sendBill } from './send'

/** ใบแจ้งยอด of everything the customer owes, as a PDF file. Loaded only when a bill is asked for */
export async function makeBill(items: readonly AppRecord[], customer: string): Promise<File> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  await loadFonts(doc)
  const now = new Date()
  const number = billNumber(now)
  drawBill(doc, { items, customer, number, now })
  // Signs that a file name cannot hold on a phone or on Windows
  const name = `ใบแจ้งยอด_${customer.replace(/[\\/:*?"<>|\s]+/g, ' ').trim()}_${number}.pdf`
  const file = new File([doc.output('blob')], name, { type: 'application/pdf' })
  keepBillNumber(number)
  return file
}
