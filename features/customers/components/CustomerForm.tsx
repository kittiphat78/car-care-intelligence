'use client'

import { lateWindow } from '@/components/patterns/late-window'

/** The form to add or change a customer */
export const CustomerForm = lateWindow(async () => (await import('./CustomerFormDialog')).CustomerFormDialog, (p) => p.open, 'เปิดฟอร์มไม่สำเร็จ ลองอีกครั้ง')
