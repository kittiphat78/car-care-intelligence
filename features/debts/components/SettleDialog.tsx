'use client'

import { useRef } from 'react'
import { reportAppError } from '@/lib/observability'
import { Plate } from '@/components/shop/Plate'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { useToast, type ToastApi } from '@/components/ui/Toast'
import { sendChange } from '@/features/records/outbox'
import { settleRecords } from '../api'
import { debtLabel, platePreview, settleOutcome, type DebtGroup } from '../logic'

// screen-specifications.md §9 · user-flows UF-DEBT-02. Settles exactly the jobs on
// screen (M007): a job paid or changed elsewhere meanwhile is skipped, and the message
// says so instead of claiming everything was cleared. "เคลียร์ยอด" closes the dialog at
// once and goes on behind (ADR-30): the card leaves straight away and comes back if the
// database says no.

const baht = (n: number) => `฿${n.toLocaleString('en-US')}`

export function SettleDialog({
  group,
  onClose,
  onSettled,
}: {
  group: DebtGroup | null
  onClose: () => void
  /** Reload the list (and the nav badge) after anything was cleared */
  onSettled: () => void
}) {
  if (!group) return null
  return <SettleBody key={group.key} group={group} onClose={onClose} onSettled={onSettled} />
}

/** "เคลียร์ยอด" on its way; a failure brings the debt back and offers to try again */
export function sendSettle(group: DebtGroup, toast: ToastApi, onSettled: () => void): void {
  const count = group.items.length
  const label = debtLabel(group)
  sendChange({ kind: 'settle', table: 'records', before: group.items }, () => settleRecords(group.items.map((r) => r.id)), {
    onSent: ({ updatedCount, total }) => {
      const outcome = settleOutcome(count, updatedCount)
      if (outcome === 'all') toast.success(`เคลียร์ยอด ${label} ${baht(total)} แล้ว`)
      else if (outcome === 'some')
        toast.info(`เคลียร์ได้ ${updatedCount} จาก ${count} คัน รวม ${baht(total)} ที่เหลือถูกเคลียร์หรือแก้จากเครื่องอื่นแล้ว`)
      else toast.error('เคลียร์ไม่ได้ ทุกคันถูกเคลียร์หรือแก้จากเครื่องอื่นแล้ว ตรวจรายการอีกครั้ง')
      onSettled()
    },
    onFailed: (error) => {
      reportAppError(error)
      toast.error(`เคลียร์ยอด ${label} ไม่สำเร็จ ยอดค้างกลับมาแล้ว`, { action: { label: 'ลองอีกครั้ง', onClick: () => sendSettle(group, toast, onSettled) } })
    },
  })
}

function SettleBody({ group, onClose, onSettled }: { group: DebtGroup; onClose: () => void; onSettled: () => void }) {
  const toast = useToast()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const { plates, more } = platePreview(group.items)

  function settle() {
    sendSettle(group, toast, onSettled)
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      variant="alert"
      title={`เคลียร์ยอด ${debtLabel(group)}`}
      initialFocusRef={cancelRef}
      footer={
        <>
          <Button ref={cancelRef} variant="secondary" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button onClick={settle}>ยืนยันรับเงินแล้ว</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-1 text-body">
        <p className="text-title-lg text-text tabular-nums">{baht(group.total)}</p>
        <p className="text-text-secondary">{group.items.length} คัน จะเปลี่ยนเป็นชำระแล้วทั้งหมด</p>
        <ul className="mt-2 flex flex-wrap items-center gap-2">
          {group.items.slice(0, plates.length).map((r) => (
            <li key={r.id} className="grid">
              <Plate plate={r.plate} size="sm" />
            </li>
          ))}
          {more > 0 && <li className="text-text-secondary">และอีก {more} คัน</li>}
        </ul>
      </div>
    </Dialog>
  )
}
