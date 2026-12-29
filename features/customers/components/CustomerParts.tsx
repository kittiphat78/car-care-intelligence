'use client'

import { useId, useRef, useState, type ReactNode } from 'react'
import { Car } from '@/components/shop/Car'
import { ShopProp } from '@/components/shop/EmptyBay'
import { Yard } from '@/components/shop/Yard'
import { showPlate } from '@/components/shop/plate-text'
import { Button } from '@/components/ui/Button'
import { CountUp } from '@/components/ui/CountUp'
import { Icon } from '@/components/ui/Icon'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/patterns/EmptyState'
import { useOnline } from '@/components/patterns/StatusBar'
import { Audit, dayOf } from '@/features/records/components/Audit'
import { IncomeRow } from '@/features/records/components/RecordRow'
import type { Record as AppRecord } from '@/types'
import { cn } from '@/lib/cn'
import { toUserMessage } from '@/lib/errors'
import type { Result } from '@/lib/result'
import { carTypeName, formatPhone, primaryPhone, sortedPhones, vehicleMake } from '../logic'
import type { Customer, CustomerHistory, CustomerVehicle } from '../types'
import { CallActions } from './CallButton'
import { DeleteCustomer } from './DeleteCustomer'

// What is known about one customer, in the order it is needed: the numbers to call, the cars,
// how often they came and what they owe, the latest records. The card beside the names and the
// customer's own page (phones) are both made of these.

/** `wall`: on the green wall of the customer's page, the first number with the cream button */
export function CustomerNumbers({ customer, wall = false, onAdd, className }: { customer: Customer; wall?: boolean; onAdd: () => void; className?: string }) {
  const phones = sortedPhones(customer)
  const mainId = primaryPhone(customer)?.id
  const quiet = wall ? 'text-on-wall-2' : 'text-text-secondary'
  if (phones.length === 0)
    return (
      <div className={cn('flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-body', quiet, className)}>
        ยังไม่มีเบอร์
        <Button variant={wall ? 'cream' : 'secondary'} leadingIcon="plus" onClick={onAdd}>
          เพิ่มเบอร์
        </Button>
      </div>
    )
  return (
    <ul aria-label="เบอร์โทร" className={cn('grid grid-cols-1 gap-2', className)}>
      {phones.map((p, i) => (
        <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-[min(100%,8rem)] flex-1">
            <span className={cn('block text-body-lg tabular-nums select-all', wall ? 'font-semibold text-on-wall' : 'text-text')}>{formatPhone(p.number)}</span>{' '}
            <span className={cn('flex flex-wrap gap-x-2 text-caption', quiet)}>
              {p.label && <span className="wrap-anywhere">{p.label}</span>} {p.id === mainId && phones.length > 1 && <span className="font-semibold">เบอร์หลัก</span>}
            </span>
          </span>
          {/* The number stands beside it: the button says only "โทร" (Phase A L4) */}
          <CallActions number={p.number} who={customer.name} short wall={wall ? (i === 0 ? 'main' : 'more') : undefined} />
        </li>
      ))}
    </ul>
  )
}

const COLUMNS = { 3: 'grid-cols-3', 4: 'grid-cols-4' }

/**
 * The customer's cars. The picture is the type; what else is known stands under the plate. Along
 * the kerb in the card, or with `bays` in painted bays: four in a line, and three when the make or
 * a note needs the room. Free bays hold the shop's things. The first rows are shown, the rest come
 * with one tap: in the yard two, so that what is owed is still on the first screen of a phone.
 */
export function CustomerCars({ cars, bays = false, className }: { cars: readonly CustomerVehicle[]; bays?: boolean; className?: string }) {
  const [all, setAll] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  if (cars.length === 0)
    return bays ? (
      <div className={className}>
        <Yard cars={[]} />
        <p className="pt-3 text-body">ยังไม่มีรถ</p>
      </div>
    ) : (
      <p className={cn('py-3 text-center text-body', className)}>ยังไม่มีรถ</p>
    )

  const known = cars.map((v) => ({ ...v, type: carTypeName(v.car_type), more: [vehicleMake(v), v.color].filter(Boolean).join(' ') }))
  const per = bays && !known.some((v) => v.more || v.note) ? 4 : 3
  const first = per * (bays ? 2 : 3)
  // In the card one more car takes less room than the button that says so
  const shown = all || cars.length <= first + (bays ? 0 : 1) ? known : known.slice(0, first)
  const left = cars.length - shown.length
  const bay = (i: number) => bays && cn('border-l-2 border-floor-line px-0.5 pt-2 pb-2.5', (i + 1) % per === 0 && 'border-r-2', i >= per && 'border-t-2')
  return (
    <div className={className}>
      <ul ref={list} tabIndex={-1} aria-label="รถ" className={cn('grid outline-none', COLUMNS[per], !bays && 'gap-x-4 gap-y-3')}>
        {shown.map((v, i) => (
          <li key={v.id} className={cn('grid min-w-0 grid-cols-1 content-start justify-items-center text-center text-caption', bay(i))}>
            <Car type={v.type} className="h-auto w-full max-w-28 text-car" />
            <span className={cn('-mt-0.5 rounded-sm border border-plate-ring bg-plate py-0.5 leading-tight font-semibold wrap-anywhere text-on-plate', per === 4 ? 'px-1' : 'text-body', per === 3 && (bays ? 'px-1.5' : 'px-2'))}>{showPlate(v.plate)}</span>{' '}
            {v.type && <span className="sr-only">{v.type}</span>} {v.more && <span className="mt-1 px-1 wrap-anywhere">{v.more}</span>} {v.note && <span className="px-1 wrap-anywhere">{v.note}</span>}
          </li>
        ))}
        {bays &&
          Array.from({ length: (per - (shown.length % per)) % per }, (_, i) => (
            <li key={i} aria-hidden="true" className={cn('grid place-items-center', bay(shown.length + i))}>
              <ShopProp index={i} className="w-10 text-prop" />
            </li>
          ))}
      </ul>
      {(bays || left > 0) && (
        <div className="mt-3 flex items-center justify-between gap-3">
          {bays && <p className="text-body">รถ {cars.length} คัน</p>}
          {left > 0 && (
            <Button
              variant="secondary"
              onClick={() => {
                setAll(true)
                // The button goes away: the keyboard stays with the cars
                list.current?.focus({ preventScroll: true })
              }}
              className={bays ? undefined : 'w-full'}
            >
              ดูอีก {left} คัน
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * How often they came, what it came to, and the latest records. `page`: the headings are on
 * screen, and the number of cars is not said again (it stands under them).
 */
export function CustomerVisits({
  customer,
  history,
  page = false,
  onRetry,
  onOpen,
  className,
}: {
  customer: Customer
  /** null while it is on its way */
  history: Result<CustomerHistory> | null
  page?: boolean
  onRetry: () => void
  onOpen: (record: AppRecord) => void
  className?: string
}) {
  const id = useId()
  const data = history?.ok ? history.data : null
  const Heading = page ? 'h2' : 'h3'
  const heading = page ? 'text-heading md:text-subheading text-text' : 'text-subheading text-text'
  return (
    <section aria-labelledby={page ? id : undefined} aria-label={page ? undefined : 'ประวัติการมาใช้บริการ'} className={className}>
      {page && (
        <h2 id={id} className={cn('pb-2', heading)}>
          ประวัติการมาใช้บริการ
        </h2>
      )}
      <dl className={cn('divide-y divide-border border-b border-border text-body', page && 'border-t')}>
        {!page && <Fact name="รถในสมุด">{customer.customer_vehicles.length > 0 ? `${customer.customer_vehicles.length} คัน` : 'ยังไม่มีรถ'}</Fact>}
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
        <SkeletonGroup label="กำลังโหลดประวัติ" className={page ? 'mt-8' : 'mt-5'}>
          <Skeleton className="mb-1 h-5 w-24" />
          {[0, 1, 2].map((i) => (
            <SkeletonRow key={i} />
          ))}
        </SkeletonGroup>
      ) : !history.ok ? (
        <ErrorState title="โหลดประวัติไม่สำเร็จ" message={toUserMessage(history.error)} onRetry={onRetry} />
      ) : (
        <>
          {history.data.digitsOnly > 0 && (
            <p className="mt-2 text-caption text-text-secondary">นับรวม {history.data.digitsOnly.toLocaleString('en-US')} รายการที่ทะเบียนตรงแค่ตัวเลข อาจเป็นรถคันอื่น</p>
          )}
          {history.data.recent.length > 0 && (
            <>
              <Heading className={cn(heading, page ? 'mt-8 md:mt-5' : 'mt-5')}>
                รายการล่าสุด
                {history.data.visits > history.data.recent.length && (
                  <span className="text-body font-normal text-text-secondary">
                    {' '}
                    ({history.data.recent.length} จาก {history.data.visits.toLocaleString('en-US')})
                  </span>
                )}
              </Heading>
              <ul className={cn('[--row-bleed:20px]', page && 'mt-1')}>
                {history.data.recent.map(({ record, sure }) => (
                  <li key={record.id} className="border-t border-border first:border-t-0">
                    <IncomeRow record={record} showDate below={sure ? undefined : 'ทะเบียนตรงแค่ตัวเลข'} onOpen={onOpen} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  )
}

function Fact({ name, children, due = false, plain = false }: { name: ReactNode; children: ReactNode; due?: boolean; plain?: boolean }) {
  return (
    <div className={cn('flex min-h-12 items-center justify-between gap-x-4 py-2 md:min-h-10', due && 'text-unpaid')}>
      <dt className={cn('flex shrink-0 items-center gap-1.5', due ? 'font-semibold' : 'text-text-secondary')}>{name}</dt>
      <dd className={cn('min-w-0 text-right wrap-anywhere whitespace-pre-line tabular-nums', !plain && 'font-semibold', !due && 'text-text')}>{children}</dd>
    </div>
  )
}

/** Who wrote the customer down, and deleting: far from everything used daily */
export function CustomerFoot({ customer, onDeleted, className }: { customer: Customer; onDeleted: () => void; className?: string }) {
  const online = useOnline()
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border py-3 pr-2 pl-5', className)}>
      <Audit row={customer} />
      <DeleteCustomer customer={customer} onDeleted={onDeleted} className="ml-auto" />
      {!online && <p className="basis-full text-caption text-text-secondary">แก้ไขและลบต้องเชื่อมต่ออินเทอร์เน็ต</p>}
    </div>
  )
}
