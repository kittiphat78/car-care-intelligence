'use client'

import { Car } from '@/components/shop/Car'
import { Plate } from '@/components/shop/Plate'
import { RoadEdge } from '@/components/shop/Street'
import { Icon } from '@/components/ui/Icon'
import { SendStatus, pendingTap, tapIncome } from '@/features/records/components/RecordRow'
import type { ShownRecord } from '@/features/records/outbox'
import { cn } from '@/lib/cn'
import { formatBangkok, shortWeekday, toBangkokDay } from '@/lib/time/bangkok'
import type { Record as AppRecord } from '@/types'

// The cars a customer has not paid for, parked on the shop's concrete floor (phones) or along
// the kerb (from 700px), the oldest first. A tap opens the car, as in every other list.

const baht = (n: number) => `฿${n.toLocaleString('en-US')}`

function CarRow({ record, onOpen }: { record: ShownRecord; onOpen: (r: AppRecord) => void }) {
  const type = record.services?.[0]
  const polish = record.type === 'polish'
  return (
    <button
      type="button"
      onClick={() => tapIncome(record, onOpen)}
      // With large text the price moves under the rest instead of squeezing it
      className="focus-ring -mx-2 flex min-h-15 w-[calc(100%+1rem)] flex-wrap items-center gap-x-2 gap-y-1 px-2 py-1.5 text-left [--focus-ring-offset:-3px] hover:bg-floor-line/25 md:mx-0 md:min-h-18 md:w-full md:gap-x-4 md:px-5"
    >
      <Car type={type} className="h-auto w-14 shrink-0 text-car-due md:w-26" />
      <span className="grid w-26 shrink-0 grid-cols-1">
        <Plate plate={record.plate} />
      </span>{' '}
      {/* Side by side where there is room for both, else one above the other */}
      <span className="flex min-w-16 flex-1 flex-wrap gap-x-4 gap-y-0.5 text-body leading-snug whitespace-nowrap text-on-floor-2">
        <span className="flex-[1_1_6rem]">
          <span className="max-md:hidden">{shortWeekday(toBangkokDay(record.created_at))} </span>
          {formatBangkok(record.created_at, { day: 'numeric', month: 'short' })}
        </span>{' '}
        <span className="flex flex-[1_1_6rem] items-center gap-1">
          <Icon name={polish ? 'polish' : 'wash'} size="sm" />
          {polish ? 'ขัดสี' : 'ล้างรถ'}
        </span>
      </span>{' '}
      <span className="ml-auto grid shrink-0 grid-cols-1 justify-items-end md:min-w-22">
        <span className="text-subheading text-on-floor tabular-nums md:text-heading">{baht(record.price)}</span>{' '}
        {record.outbox && (
          <span className="text-caption">
            <SendStatus status={record.outbox} />
          </span>
        )}
      </span>{' '}
      {/* The type is said by the picture; last, so the name begins with the text on screen */}
      <span className="sr-only">
        {type} {pendingTap(record.outbox, record.client_request_id)?.hint ?? 'แตะเพื่อแก้ไข'}
      </span>
    </button>
  )
}

export function DebtCars({ id, cars, onOpen, className }: { id: string; cars: readonly ShownRecord[]; onOpen: (r: AppRecord) => void; className?: string }) {
  return (
    <div id={id} className={cn('flex flex-col bg-floor text-on-floor md:bg-road', className)}>
      <RoadEdge className="max-md:hidden" />
      <ul className="relative divide-y-2 divide-floor-line px-(--page-gutter) md:px-0 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]">
        {cars.map((r) => (
          <li key={r.id}>
            <CarRow record={r} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </div>
  )
}
