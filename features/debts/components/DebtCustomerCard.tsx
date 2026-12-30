'use client'

import { useId, useMemo, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { CountUp } from '@/components/ui/CountUp'
import { Icon } from '@/components/ui/Icon'
import { DebtContact } from '@/features/customers/components/DebtContact'
import { formatPhone, matchDebtGroup, primaryPhone } from '@/features/customers/logic'
import type { Customer } from '@/features/customers/types'
import { cn } from '@/lib/cn'
import { useHydrated } from '@/lib/use-hydrated'
import type { Record as AppRecord } from '@/types'
import { UNNAMED_KEY, debtLabel, type DebtGroup } from '../logic'
import { DebtCars } from './DebtCars'
import { CUSTOMER, DETAIL } from './DebtsFrame'

// One customer who owes: the name with how much and for how long, what to do about it (the
// bill first), and the cars. On phones and upright tablets a tap on the name unfolds the cars.
// From 1000px the name is a line of the list, and the rest stands beside the list for the one
// customer who is `shown` there.

const baht = (n: number) => `฿${n.toLocaleString('en-US')}`

/** From 14 days on bold and orange, with a clock */
function Age({ group }: { group: DebtGroup }) {
  const text = group.oldestDays === 0 ? 'ค้างวันนี้' : `ค้าง ${group.oldestDays} วัน`
  if (!group.urgent) return <span>{text}</span>
  return (
    <span className="inline-flex items-center gap-1 font-semibold text-unpaid">
      <Icon name="clock" size="sm" />
      {text}
    </span>
  )
}

export interface DebtCustomerCardProps {
  group: DebtGroup
  /** Its cars are unfolded under the name (below 1000px) */
  open: boolean
  /** It stands beside the names (from 1000px) */
  shown: boolean
  /** The screen has the names and the bill beside each other */
  beside: boolean
  online: boolean
  billing: boolean
  /** The customer directory; null while it loads or when it failed */
  customers: readonly Customer[] | null
  /** The directory is still on its way */
  findingCustomers?: boolean
  onPick: (g: DebtGroup, name: HTMLElement) => void
  /** Up or down from this name to the next one, where the names are a list */
  onStep: (from: HTMLElement, step: 1 | -1) => void
  onBill: (g: DebtGroup) => void
  onSettle: (g: DebtGroup) => void
  onOpenRow: (r: AppRecord) => void
  onAddCustomer: (g: DebtGroup) => void
}

export function DebtCustomerCard({
  group,
  open,
  shown,
  beside,
  online,
  billing,
  customers,
  findingCustomers = false,
  onPick,
  onStep,
  onBill,
  onSettle,
  onOpenRow,
  onAddCustomer,
}: DebtCustomerCardProps) {
  const id = useId()
  const carsId = `${id}-cars`
  const label = debtLabel(group)
  const unnamed = group.key === UNNAMED_KEY
  const matches = useMemo(() => (customers ? matchDebtGroup(customers, { name: unnamed ? null : group.name, plates: group.plates }) : null), [customers, unnamed, group.name, group.plates])
  const phone = matches?.length === 1 ? primaryPhone(matches[0]) : null
  const unfolded = beside ? shown : open

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (!beside || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
    e.preventDefault()
    onStep(e.currentTarget, e.key === 'ArrowDown' ? 1 : -1)
  }

  const actions = (
    <div key="actions" className="flex flex-wrap gap-2 px-(--page-gutter) pb-4 md:px-5 lg:order-1 lg:pb-5 pc-short:pb-4">
      <Button
        leadingIcon="receipt"
        isLoading={billing}
        loadingText="กำลังสร้างบิล"
        onClick={() => onBill(group)}
        aria-label={`สร้างบิล ${label}`}
        className="grow-99 basis-28 px-2! md:max-w-70 md:basis-40"
      >
        สร้างบิล
      </Button>
      <Button
        variant="secondary"
        disabled={!online}
        onClick={() => onSettle(group)}
        aria-label={`เคลียร์ยอด ${label}`}
        aria-describedby={online ? undefined : `${id}-offline`}
        className="grow basis-24 px-2! whitespace-nowrap md:grow-0 md:basis-auto md:px-4!"
      >
        เคลียร์ยอด
      </Button>
      <DebtContact
        name={unnamed ? null : group.name}
        matches={matches}
        loading={findingCustomers}
        onAdd={() => onAddCustomer(group)}
        // The unnamed cars may get a button only when the directory is here: on its own line on
        // phones, so it never pushes "เคลียร์ยอด" away from under a finger (QA DEF-03)
        className={cn('grow px-2! whitespace-nowrap md:grow-0 md:basis-auto md:px-4!', unnamed ? 'max-md:basis-full' : 'basis-24')}
      />
      {!online && (
        <p id={`${id}-offline`} className="order-last basis-full text-caption text-text-secondary">
          เคลียร์ยอดต้องเชื่อมต่ออินเทอร์เน็ต
        </p>
      )}
    </div>
  )
  // On phones the one who is `shown` beside the names is not on the screen; the server cannot know
  const hydrated = useHydrated()
  const cars = (open || (shown && (beside || !hydrated))) && (
    <DebtCars
      key="cars"
      id={carsId}
      cars={group.items}
      onOpen={onOpenRow}
      className={cn('max-lg:mb-4 motion-safe:max-lg:animate-fade-in lg:order-2 lg:min-h-0', !open && 'max-lg:hidden')}
    />
  )

  return (
    <article aria-labelledby={id} className={CUSTOMER}>
      <div
        className={cn(
          'relative flex flex-wrap items-baseline gap-x-2 gap-y-1 py-3 pr-11 pl-(--page-gutter) hover:bg-surface-2 md:rounded-xl md:pl-5 lg:min-h-19 lg:rounded-none lg:py-3.5 lg:pr-5',
          shown && 'lg:bg-primary-subtle!',
        )}
      >
        {/* The name is never cut (who to chase). With large text the amount moves under it */}
        <h2 id={id} className="min-w-[min(100%,8rem)] flex-1 text-subheading wrap-anywhere text-text">
          <button
            type="button"
            data-debt-name={group.key}
            aria-expanded={unfolded}
            aria-controls={unfolded ? carsId : undefined}
            onClick={(e) => onPick(group, e.currentTarget)}
            onKeyDown={onKeyDown}
            // The whole head is the button; the focus ring goes around all of it
            className="block text-left outline-none after:absolute after:inset-0 focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-focus"
          >
            {label}
          </button>
        </h2>{' '}
        <p className="ml-auto shrink-0 text-heading text-text tabular-nums lg:text-subheading">{baht(group.total)}</p>{' '}
        <p className="flex basis-full flex-wrap gap-x-4 text-body text-text-secondary">
          <Age group={group} /> <span>{group.items.length} คัน</span>
        </p>
        <Icon name="chevron-down" className={cn('absolute top-3.5 right-4 transition-transform duration-200 lg:hidden', open && 'rotate-180')} />
      </div>

      <div className={cn('flex flex-col', DETAIL, !shown && 'lg:hidden')}>
        {shown && (
          <div className="flex shrink-0 items-start justify-between gap-4 px-5 pt-5 pb-3 max-lg:hidden pc-short:pt-4">
            <div className="min-w-0">
              <p className="text-heading wrap-anywhere text-text">{label}</p>
              <p className="mt-1 flex flex-wrap gap-x-4 text-body text-text-secondary">
                <Age group={group} /> <span>{group.items.length} คัน</span> {phone && <span className="tabular-nums">{formatPhone(phone.number)}</span>}
              </p>
            </div>
            <CountUp value={group.total} className="shrink-0 text-total text-unpaid" />
          </div>
        )}
        {/* Beside the names the buttons stand above the cars; the keyboard goes the same way */}
        {beside ? [actions, cars] : [cars, actions]}
      </div>
    </article>
  )
}
