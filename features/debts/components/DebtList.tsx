'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CountUp } from '@/components/ui/CountUp'
import type { Customer } from '@/features/customers/types'
import { useMediaQuery } from '@/lib/use-media-query'
import type { Record as AppRecord } from '@/types'
import { debtTotals, type DebtGroup } from '../logic'
import { DebtCustomerCard } from './DebtCustomerCard'
import { DebtColumns, DebtSign } from './DebtsFrame'

/** Room for the names and one customer's bill side by side (lg) */
const BESIDE = '(min-width: 62.5rem)'

const nameButtons = () => [...document.querySelectorAll<HTMLElement>('[data-debt-name]')]

export interface DebtListProps {
  groups: readonly DebtGroup[]
  online: boolean
  /** Key of the customer whose bill is being made */
  billing: string | null
  customers: readonly Customer[] | null
  findingCustomers: boolean
  onBill: (g: DebtGroup) => void
  onSettle: (g: DebtGroup) => void
  onOpenRow: (r: AppRecord) => void
  onAddCustomer: (g: DebtGroup) => void
}

/** Everybody who owes. One customer is open at a time; beside the names there is always one, the first to begin with */
export function DebtList({ groups, billing, onSettle, ...rest }: DebtListProps) {
  const beside = useMediaQuery(BESIDE)
  const [picked, setPicked] = useState<string | null>(null)
  const totals = debtTotals(groups)
  const shown = groups.some((g) => g.key === picked) ? picked : groups[0]?.key

  // Opening one customer folds the one above it away. The name just tapped stays where it is
  // under the finger, instead of sliding up out of the screen with the cars that went
  const held = useRef<{ name: HTMLElement; top: number } | null>(null)
  useLayoutEffect(() => {
    if (!held.current) return
    const { name, top } = held.current
    held.current = null
    const moved = name.getBoundingClientRect().top - top
    if (moved !== 0) window.scrollBy(0, moved)
  }, [picked])

  // A customer just cleared is gone, and with them the button the keyboard was on: beside the
  // names it goes on from the one who is shown now, not from the top of the page
  const clearing = useRef<string | null>(null)
  useEffect(() => {
    if (clearing.current === null || groups.some((g) => g.key === clearing.current)) return
    clearing.current = null
    if (beside && document.activeElement === document.body) nameButtons().find((n) => n.dataset.debtName === shown)?.focus({ preventScroll: true })
  }, [groups, beside, shown])

  function settle(g: DebtGroup) {
    clearing.current = g.key
    onSettle(g)
  }

  function pick(g: DebtGroup, name: HTMLElement) {
    if (beside) return setPicked(g.key)
    held.current = { name, top: name.getBoundingClientRect().top }
    setPicked((now) => (now === g.key ? null : g.key))
  }

  function step(from: HTMLElement, by: 1 | -1) {
    const names = nameButtons()
    const next = names[names.indexOf(from) + by]
    if (!next) return
    next.focus()
    setPicked(next.dataset.debtName ?? null)
  }

  return (
    <DebtColumns
      sign={
        <DebtSign who={`${totals.customers} ราย ${totals.cars} คัน`}>
          <CountUp value={totals.total} />
        </DebtSign>
      }
    >
      {groups.map((g) => (
        <DebtCustomerCard key={g.key} group={g} open={g.key === picked} shown={g.key === shown} beside={beside} billing={billing === g.key} onPick={pick} onStep={step} onSettle={settle} {...rest} />
      ))}
    </DebtColumns>
  )
}
