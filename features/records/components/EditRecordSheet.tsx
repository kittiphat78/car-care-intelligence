'use client'

import { useEffect, useRef, useState } from 'react'
import { useToast } from '@/components/ui/Toast'
import { reportAppError } from '@/lib/observability'
import { toAppError } from '@/lib/errors'
import { whenIdle } from '@/lib/when-idle'
import type { EditRecordDialog, EditRecordDialogProps } from './EditRecordDialog'

// The edit sheet, for pages that show rows but are opened far more often than a row is changed:
// its code comes after the page, when the device is idle, and not with the page.

let ready: typeof EditRecordDialog | null = null
const load = async () => (ready ??= (await import('./EditRecordDialog')).EditRecordDialog)

export function EditRecordSheet(props: EditRecordDialogProps) {
  const { target, onClose } = props
  const toast = useToast()
  const [Sheet, setSheet] = useState(() => ready)
  // Without a connection this one may fail: a tap on a row asks again
  useEffect(() => whenIdle(() => void load().then((loaded) => setSheet(() => loaded), () => {})), [])

  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  const waiting = target !== null && !Sheet
  useEffect(() => {
    if (!waiting) return
    let gone = false
    load().then(
      (loaded) => !gone && setSheet(() => loaded),
      (cause) => {
        if (gone) return
        reportAppError(toAppError(cause))
        toast.error('เปิดรายการไม่สำเร็จ ลองอีกครั้ง')
        closeRef.current()
      },
    )
    return () => {
      gone = true
    }
  }, [waiting, toast])

  // Stays once it is here: it asks before unsaved changes are lost, also after the back button
  return Sheet && <Sheet {...props} />
}
