import type { Expense, Record as AppRecord } from '@/types'

/** ฉบับธนาคาร: one page to hand in, then every row. ฉบับภายใน: months compared, customers, debts */
export type ExportMode = 'bank' | 'internal'

export interface MonthRef {
  year: number
  month: number
}

/** Oldest first, as `loadExportRange` returns them */
export interface ExportData {
  records: readonly AppRecord[]
  expenses: readonly Expense[]
}

/** What both files need besides the rows */
export interface BookInfo {
  from: MonthRef
  to: MonthRef
  shop: { name: string; address: string; phone: string }
  now: Date
}
