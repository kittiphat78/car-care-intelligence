'use client'

import { lateWindow } from '@/components/patterns/late-window'

/** The edit sheet, for pages that show rows but are opened far more often than a row is changed */
export const EditRecordSheet = lateWindow(async () => (await import('./EditRecordDialog')).EditRecordDialog, (p) => p.target !== null, 'เปิดรายการไม่สำเร็จ ลองอีกครั้ง')
