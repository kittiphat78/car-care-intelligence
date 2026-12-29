'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Car } from '@/components/shop/Car'
import { RoadEdge } from '@/components/shop/Street'
import { showPlate } from '@/components/shop/plate-text'
import { Button } from '@/components/ui/Button'
import { CountUp } from '@/components/ui/CountUp'
import { Icon } from '@/components/ui/Icon'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/patterns/EmptyState'
import { useOnline } from '@/components/patterns/StatusBar'
import { Audit, dayOf } from '@/features/records/components/Audit'
import { EditRecordSheet } from '@/features/records/components/EditRecordSheet'
import { IncomeRow } from '@/features/records/components/RecordRow'
import { useEditParam } from '@/features/records/useEditParam'
import { cn } from '@/lib/cn'
import { toUserMessage } from '@/lib/errors'
import { carTypeName, formatPhone, primaryPhone, sortedPhones, vehicleMake, vehiclesFor, type SearchMatch } from '../logic'
import type { Customer, CustomerVehicle } from '../types'
import { useCustomerHistory } from '../useCustomerHistory'
import { CallActions } from './CallButton'
import { CARD } from './CustomersFrame'
import { DeleteCustomer } from './DeleteCustomer'

// One customer beside the names (from 700px): the numbers to call, the cars along the kerb, how
// often they came and what they owe, and the latest records. Phones have a page of its own for it.

export interface CustomerCardProps {
  customer: Customer
  /** What the search found: the car it is about stands first */
  match: SearchMatch | null
  /** It is on screen: only then its history is asked for */
  visible: boolean
  /** Changes when it is opened with Enter: the keyboard goes on from here */
  focus: number | undefined
  onEdit: () => void
  /** The form, with the cursor in the box of the number */
  onAddPhone: () => void
  onDeleted: () => void
  /** Escape: back to the name */
  onLeave: () => void
}

export function CustomerCard({ customer, match, visible, focus, onEdit, onAddPhone, onDeleted, onLeave }: CustomerCardProps) {
  const id = useId()
  const ref = useRef<HTMLElement>(null)
  const online = useOnline()
  const { history, reload } = useCustomerHistory(customer.id, customer.updated_at ?? '', visible)
  const data = history?.ok ? history.data : null
  const edit = useEditParam({ income: data?.recent.map((r) => r.record) ?? [], ready: history !== null })
  useEffect(() => {
    if (focus !== undefined) ref.current?.focus()
  }, [focus])

  const phones = sortedPhones(customer)
  const mainId = primaryPhone(customer)?.id

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby={id}
      onKeyDown={(e) => {
        // A dialog opened from here is inside this part of the page too: its own Escape closes it
        if (e.key !== 'Escape' || (e.target as HTMLElement).closest('dialog')) return
        onLeave()
      }}
      className={CARD}
    >
      <div className="flex items-start gap-3 px-5 pt-5 pb-3 pc-short:pt-4">
        <h2 id={id} className="min-w-0 flex-1 pt-2 text-heading wrap-anywhere text-text">
          {customer.name}
        </h2>
        <Button variant="secondary" leadingIcon="pencil" onClick={onEdit}>
          แก้ไข
        </Button>
      </div>

      {phones.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pb-4 text-body text-text-secondary">
          ยังไม่มีเบอร์
          <Button variant="secondary" leadingIcon="plus" onClick={onAddPhone}>
            เพิ่มเบอร์
          </Button>
        </div>
      ) : (
        <ul aria-label="เบอร์โทร" className="grid grid-cols-1 gap-2 px-5 pb-4">
          {phones.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-[min(100%,8.5rem)] flex-1">
                <span className="block text-body-lg text-text tabular-nums select-all">{formatPhone(p.number)}</span>{' '}
                <span className="flex flex-wrap gap-x-2 text-caption text-text-secondary">
                  {p.label && <span className="wrap-anywhere">{p.label}</span>} {p.id === mainId && phones.length > 1 && <span className="font-semibold">เบอร์หลัก</span>}
                </span>
              </span>
              {/* The number stands beside it: the button says only "โทร" (Phase A L4) */}
              <CallActions number={p.number} who={customer.name} short />
            </li>
          ))}
        </ul>
      )}

      <RoadEdge />
      <CustomerCars cars={vehiclesFor(customer, match)} />

      <section aria-label="ประวัติการมาใช้บริการ" className="px-5 pt-1 pb-3">
        <dl className="divide-y divide-border border-b border-border text-body">
          <Fact name="รถในสมุด">{customer.customer_vehicles.length > 0 ? `${customer.customer_vehicles.length} คัน` : 'ยังไม่มีรถ'}</Fact>
          {history?.ok !== false && (
            <>
              <Fact name="มาใช้บริการ">{data ? `${data.visits.toLocaleString('en-US')} ครั้ง` : <Skeleton className="h-5 w-16" />}</Fact>
              <Fact name="ล่าสุด">{data ? data.lastVisit ? dayOf(data.lastVisit) : 'ยังไม่เคย' : <Skeleton className="h-5 w-20" />}</Fact>
              <Fact name="ยอดรวม">{data ? <CountUp value={data.total} openingMs={600} /> : <Skeleton className="h-5 w-18" />}</Fact>
            </>
          )}
          {data && data.unpaidCount > 0 && (
            <Fact
              due
              name={
                <>
                  <Icon name="clock" size="sm" />
                  ค้างชำระ {data.unpaidCount.toLocaleString('en-US')} คัน
                </>
              }
            >
              <CountUp value={data.unpaidTotal} openingMs={600} />
            </Fact>
          )}
          {customer.note && (
            <Fact name="หมายเหตุ" plain>
              {customer.note}
            </Fact>
          )}
        </dl>

        {history === null ? (
          <SkeletonGroup label="กำลังโหลดประวัติ" className="mt-5">
            <Skeleton className="mb-1 h-5 w-24" />
            {[0, 1, 2].map((i) => (
              <SkeletonRow key={i} />
            ))}
          </SkeletonGroup>
        ) : !history.ok ? (
          <ErrorState title="โหลดประวัติไม่สำเร็จ" message={toUserMessage(history.error)} onRetry={() => void reload()} />
        ) : (
          <>
            {history.data.digitsOnly > 0 && (
              <p className="mt-2 text-caption text-text-secondary">นับรวม {history.data.digitsOnly.toLocaleString('en-US')} รายการที่ทะเบียนตรงแค่ตัวเลข อาจเป็นรถคันอื่น</p>
            )}
            {history.data.recent.length > 0 && (
              <>
                <h3 className="mt-5 text-subheading text-text">
                  รายการล่าสุด
                  {history.data.visits > history.data.recent.length && (
                    <span className="text-body font-normal text-text-secondary">
                      {' '}
                      ({history.data.recent.length} จาก {history.data.visits.toLocaleString('en-US')})
                    </span>
                  )}
                </h3>
                <ul className="[--row-bleed:20px]">
                  {history.data.recent.map(({ record, sure }) => (
                    <li key={record.id} className="border-t border-border first:border-t-0">
                      <IncomeRow record={record} showDate below={sure ? undefined : 'ทะเบียนตรงแค่ตัวเลข'} onOpen={(r) => edit.open('income', r.id)} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border py-3 pr-2 pl-5">
        <Audit row={customer} />
        <DeleteCustomer customer={customer} onDeleted={onDeleted} className="ml-auto" />
        {!online && <p className="basis-full text-caption text-text-secondary">แก้ไขและลบต้องเชื่อมต่ออินเทอร์เน็ต</p>}
      </div>

      <EditRecordSheet target={edit.target} onClose={edit.close} onChanged={() => void reload()} />
    </section>
  )
}

function Fact({ name, children, due = false, plain = false }: { name: ReactNode; children: ReactNode; due?: boolean; plain?: boolean }) {
  return (
    <div className={cn('flex min-h-10 items-center justify-between gap-x-4 py-2', due && 'text-unpaid')}>
      <dt className={cn('flex shrink-0 items-center gap-1.5', due ? 'font-semibold' : 'text-text-secondary')}>{name}</dt>
      <dd className={cn('min-w-0 text-right wrap-anywhere whitespace-pre-line tabular-nums', !plain && 'font-semibold', !due && 'text-text')}>{children}</dd>
    </div>
  )
}

/** Three rows of three; the rest come with one tap */
const CARS_SHOWN = 9

/** The customer's cars, parked along the kerb. The picture is the type; what else is known stands under the plate */
function CustomerCars({ cars }: { cars: readonly CustomerVehicle[] }) {
  const [all, setAll] = useState(false)
  if (cars.length === 0) return <p className="bg-road px-5 py-6 text-center text-body text-on-floor-2">ยังไม่มีรถ</p>
  // One more car takes less room than the button that says so
  const shown = all || cars.length <= CARS_SHOWN + 1 ? cars : cars.slice(0, CARS_SHOWN)
  return (
    <div className="bg-road px-5 pt-3 pb-4">
      <ul aria-label="รถ" className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-x-4 gap-y-3">
        {shown.map((v) => {
          const type = carTypeName(v.car_type)
          const more = [vehicleMake(v), v.color].filter(Boolean).join(' ')
          return (
            <li key={v.id} className="grid grid-cols-1 content-start justify-items-center text-center text-caption text-on-floor-2">
              <Car type={type} className="h-auto w-full max-w-28 text-car" />
              <span className="-mt-0.5 rounded-sm border border-plate-ring bg-plate px-2 py-0.5 text-body leading-tight font-semibold wrap-anywhere text-on-plate">{showPlate(v.plate)}</span>{' '}
              {type && <span className="sr-only">{type}</span>} {more && <span className="mt-1 wrap-anywhere">{more}</span>} {v.note && <span className="wrap-anywhere">{v.note}</span>}
            </li>
          )
        })}
      </ul>
      {shown.length < cars.length && (
        <Button variant="secondary" onClick={() => setAll(true)} className="mt-3 w-full">
          ดูอีก {cars.length - shown.length} คัน
        </Button>
      )}
    </div>
  )
}
