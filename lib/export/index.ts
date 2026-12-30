import { saveAs } from 'file-saver'
import { SHOP } from '@/lib/shop'
import { bankBook } from './bank'
import { internalBook } from './internal'
import type { ExportData, ExportMode, MonthRef } from './types'

export type { ExportData, ExportMode, MonthRef } from './types'

export interface ExportOptions {
  mode: ExportMode
  from: MonthRef
  to: MonthRef
  /** Without ".xlsx" */
  fileName: string
}

/** Builds one of the two Excel files and downloads it. False when there is nothing to put in it */
export async function exportToExcel(data: ExportData, { mode, from, to, fileName }: ExportOptions): Promise<boolean> {
  if (data.records.length === 0 && data.expenses.length === 0) return false
  const build = mode === 'internal' ? internalBook : bankBook
  const buffer = await build(data, { from, to, shop: SHOP, now: new Date() }).xlsx.writeBuffer()
  saveAs(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${fileName}.xlsx`)
  return true
}
