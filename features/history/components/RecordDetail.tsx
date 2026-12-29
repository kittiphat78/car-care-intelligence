import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button, IconButton } from '@/components/ui/Button'
import { formatBaht } from '@/components/ui/CountUp'
import { Car } from '@/components/shop/Car'
import { Plate } from '@/components/shop/Plate'
import { cn } from '@/lib/cn'
import { formatBangkok, toBangkokDay } from '@/lib/time/bangkok'
import { dayName } from '@/features/dashboard/logic'
import { PayStatus } from '@/features/records/components/RecordRow'
import type { EditTarget } from '@/features/records/components/EditRecordDialog'
import { DEFAULT_CUSTOMER_NAME } from '@/types'

// Everything about one row, in the card beside the list (from 700px). Phones open the edit
// dialog instead, which shows the same.

const when = (at: string) => `${dayName(toBangkokDay(at))} ${formatBangkok(at, { hour: '2-digit', minute: '2-digit', hour12: false })} น.`

export interface RecordDetailProps {
  target: EditTarget
  /** Opened with the keyboard: the focus moves here from the row */
  focus: boolean
  onEdit: () => void
  onClose: () => void
}

export function RecordDetail({ target, focus, onEdit, onClose }: RecordDetailProps) {
  const id = useId()
  const ref = useRef<HTMLElement>(null)
  const rowId = target.row.id
  useEffect(() => {
    if (focus) ref.current?.focus()
  }, [focus, rowId])

  const { row } = target
  const audit: Array<[string, ReactNode]> = [
    ['เพิ่มโดย', row.created_by_email || 'ไม่ทราบ'],
    ...(row.updated_at ? ([['แก้ไขล่าสุด', <Edited key="edited" by={row.updated_by_email} at={row.updated_at} />]] as Array<[string, ReactNode]>) : []),
  ]
  const facts: Array<[string, ReactNode]> =
    target.kind === 'income'
      ? [
          ['งาน', target.row.type === 'polish' ? 'ขัดสี' : 'ล้างรถ'],
          ['ลูกค้า', target.row.customer_name || DEFAULT_CUSTOMER_NAME],
          ['ยี่ห้อ', target.row.services?.[1] || 'ไม่ได้ระบุ'],
          ['วันที่', when(row.created_at)],
          ...(target.row.seq_number != null ? ([['คันที่', `${target.row.seq_number} ของวัน`]] as Array<[string, ReactNode]>) : []),
          ['หมายเหตุ', target.row.services?.[2] || 'ไม่มี'],
          ...audit,
        ]
      : [['วันที่', when(row.created_at)], ['หมายเหตุ', target.row.note || 'ไม่มี'], ...audit]

  return (
    <section ref={ref} tabIndex={-1} aria-labelledby={id} className="outline-none">
      <div className="flex items-start gap-3">
        <h2 id={id} className="min-w-0 text-heading">
          {target.kind === 'income' ? <Plate plate={target.row.plate} size="lg" /> : <span className="block py-2.5 wrap-anywhere">{target.row.title}</span>}
        </h2>
        {target.kind === 'income' && (
          <p className="grid justify-items-center text-caption whitespace-nowrap text-text-secondary">
            <Car type={target.row.services?.[0]} className="w-17 text-car" />
            {target.row.services?.[0]}
          </p>
        )}
        <IconButton icon="x" aria-label="ปิดรายละเอียด" onClick={onClose} className="-mr-1 ml-auto" />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border pb-3">
        <p className="flex flex-wrap items-baseline gap-x-3 text-title-lg">
          {formatBaht(target.kind === 'income' ? target.row.price : -target.row.amount)}{' '}
          {target.kind === 'income' && (
            <span className="text-body font-normal">
              <PayStatus unpaid={target.row.payment_status === 'unpaid'} />
            </span>
          )}
        </p>
        <Button variant="secondary" leadingIcon="pencil" onClick={onEdit}>
          แก้ไข
        </Button>
      </div>
      <dl className="divide-y divide-border text-body">
        {facts.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-x-4 py-2">
            <dt className="shrink-0 text-text-secondary">{name}</dt>
            <dd className={cn('min-w-0 text-right wrap-anywhere text-text')}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Edited({ by, at }: { by?: string; at: string }) {
  return (
    <>
      <span className="block">{when(at)}</span> {by && <span className="block">{by}</span>}
    </>
  )
}
