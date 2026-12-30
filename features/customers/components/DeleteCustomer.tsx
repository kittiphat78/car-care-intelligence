'use client'

import { useState } from 'react'
import { toUserMessage } from '@/lib/errors'
import { reportAppError } from '@/lib/observability'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { ConfirmDialog } from '@/components/patterns/ConfirmDialog'
import { useOnline } from '@/components/patterns/StatusBar'
import { deleteCustomer } from '../api'
import { dropCustomer } from '../memory'
import type { Customer } from '../types'

/** "ลบลูกค้า", the question before it, and the delete itself */
export function DeleteCustomer({ customer, onDeleted, className }: { customer: Customer; onDeleted: () => void; className?: string }) {
  const toast = useToast()
  const online = useOnline()
  const [asking, setAsking] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const phones = customer.customer_phones.length
  const vehicles = customer.customer_vehicles.length
  const what = [phones && `เบอร์ ${phones} เบอร์`, vehicles && `รถ ${vehicles} คัน`].filter(Boolean).join(' และ')

  async function remove() {
    setDeleting(true)
    const result = await deleteCustomer(customer.id)
    if (result.ok || result.error.code === 'NOT_FOUND') {
      dropCustomer(customer.id)
      setAsking(false)
      if (result.ok) toast.success(`ลบ ${customer.name} แล้ว`)
      else toast.info('ลูกค้านี้ถูกลบไปแล้ว')
      onDeleted()
      return
    }
    setDeleting(false)
    setAsking(false)
    reportAppError(result.error)
    toast.error(`ลบไม่สำเร็จ ${toUserMessage(result.error)}`)
  }

  return (
    <>
      <Button variant="danger-ghost" leadingIcon="trash" disabled={!online} onClick={() => setAsking(true)} className={className}>
        ลบลูกค้า
      </Button>
      <ConfirmDialog
        open={asking}
        title={`ลบ ${customer.name} ใช่ไหม`}
        confirmLabel="ลบลูกค้า"
        confirmVariant="danger"
        isLoading={deleting}
        loadingText="กำลังลบ"
        onCancel={() => setAsking(false)}
        onConfirm={() => void remove()}
      >
        {what && <p>{what} จะถูกลบด้วย</p>}
        <p>ประวัติการล้างรถไม่ถูกลบ</p>
      </ConfirmDialog>
    </>
  )
}
