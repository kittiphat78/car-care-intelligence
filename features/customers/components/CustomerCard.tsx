'use client'

import { useEffect, useId, useRef } from 'react'
import { RoadEdge } from '@/components/shop/Street'
import { Button } from '@/components/ui/Button'
import { EditRecordSheet } from '@/features/records/components/EditRecordSheet'
import { useEditParam } from '@/features/records/useEditParam'
import { vehiclesFor, type SearchMatch } from '../logic'
import type { Customer } from '../types'
import { useCustomerHistory } from '../useCustomerHistory'
import { CustomerCars, CustomerFoot, CustomerNumbers, CustomerVisits } from './CustomerParts'
import { CARD } from './CustomersFrame'

// One customer beside the names (from 700px). Phones have a page of its own for it
// (CustomerDetailScreen), made of the same parts.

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
  const { history, reload } = useCustomerHistory(customer.id, customer.updated_at ?? '', visible)
  const edit = useEditParam({ income: history?.ok ? history.data.recent.map((r) => r.record) : [], ready: history !== null })
  useEffect(() => {
    if (focus !== undefined) ref.current?.focus()
  }, [focus])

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
      <CustomerNumbers customer={customer} onAdd={onAddPhone} className="px-5 pb-4" />
      <RoadEdge />
      <CustomerCars cars={vehiclesFor(customer, match)} className="bg-road px-5 pt-3 pb-4 text-on-floor-2" />
      <CustomerVisits customer={customer} history={history} onRetry={() => void reload()} onOpen={(r) => edit.open('income', r.id)} className="px-5 pt-1 pb-3" />
      <CustomerFoot customer={customer} onDeleted={onDeleted} />
      <EditRecordSheet target={edit.target} onClose={edit.close} onChanged={() => void reload()} />
    </section>
  )
}
