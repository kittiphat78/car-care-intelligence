'use client'

import { AppLink } from '@/components/ui/AppLink'
import { useState } from 'react'
import { Button, buttonClassName } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { primaryPhone } from '../logic'
import type { Customer } from '../types'
import { CallActions, CallLink } from './CallButton'

// docs/features/customer-directory.md §6.5 (US-10) — how to reach a customer who owes: one
// button of the row "สร้างบิล เคลียร์ยอด โทร". Records have no customer id (ADR-21): who it is
// was looked up by the plates, then the name (matchDebtGroup).

export interface DebtContactProps {
  /** The name on the records; null for cars without one (matched by plates only) */
  name: string | null
  /** Who it is in the directory; null while that loads or when it failed (then nothing is shown) */
  matches: readonly Customer[] | null
  /** The directory is still on its way: hold the button's place */
  loading?: boolean
  /** No customer found: add one with this name and these plates */
  onAdd: () => void
  /** Width of the button in its row */
  className?: string
}

// Three buttons share the line of a phone: the ones with more to say go without their icon
const NO_ICON = 'max-md:[&>svg]:hidden'

export function DebtContact({ name, matches, loading = false, onAdd, className }: DebtContactProps) {
  const [picking, setPicking] = useState(false)
  // A customer with a name always gets a button (call or add), so its place is kept while the
  // directory loads: it appeared a moment later and pushed "เคลียร์ยอด" away as it was being
  // tapped (QA DEF-03). Cars without a name may get none, so they keep no place.
  if (!matches) return loading && name ? <Skeleton className={cn('h-12 rounded-md md:min-w-22 mouse:h-11', className)} /> : null

  // Not in the directory yet (AC-10-3); the unnamed group has nobody to add
  if (matches.length === 0) {
    return name ? (
      <Button variant="secondary" leadingIcon="plus" onClick={onAdd} aria-label={`เพิ่มเบอร์ ${name}`} className={cn(NO_ICON, className)}>
        เพิ่มเบอร์
      </Button>
    ) : null
  }

  // One customer (AC-10-1)
  if (matches.length === 1) {
    const customer = matches[0]
    const phone = primaryPhone(customer)
    const other = customer.name !== name
    return (
      <>
        {phone ? (
          // The number is read out with the label; on a computer it stands beside the name
          <CallLink number={phone.number} who={customer.name} short className={className} />
        ) : (
          <AppLink
            href={`/customers/${customer.id}?edit=customer:${customer.id}`}
            aria-label={`เพิ่มเบอร์ ${customer.name}`}
            className={cn(buttonClassName({ variant: 'secondary' }), NO_ICON, className)}
          >
            <Icon name="plus" />
            เพิ่มเบอร์
          </AppLink>
        )}
        {/* Who is called, when the directory knows the car under another name */}
        {other && (
          <p className="order-last basis-full text-caption text-text-secondary">
            ในสมุดลูกค้าชื่อ{' '}
            <AppLink href={`/customers/${customer.id}`} className="focus-ring rounded-sm text-link underline underline-offset-4">{customer.name}</AppLink>
          </p>
        )}
      </>
    )
  }

  // Several (a plate typed as digits only, or the same car under two names): the user picks (AC-10-2)
  return (
    <>
      <Button variant="secondary" leadingIcon="phone" onClick={() => setPicking(true)} aria-label={`โทร (${matches.length} ราย)${name ? ` ${name}` : ''}`} className={cn(NO_ICON, className)}>
        โทร ({matches.length} ราย)
      </Button>
      <Dialog open={picking} onClose={() => setPicking(false)} title={name ? `โทรหา ${name}` : 'โทรหาลูกค้า'} description="ตรงกับลูกค้าหลายราย เลือกรายที่จะโทร">
        <ul className="grid grid-cols-1 divide-y divide-border">
          {matches.map((c) => {
            const phone = primaryPhone(c)
            return (
              <li key={c.id} className="grid grid-cols-1 gap-2 py-3">
                <AppLink href={`/customers/${c.id}`} className="focus-ring justify-self-start rounded-sm text-body font-semibold text-link underline-offset-4 hover:underline">
                  {c.name}
                </AppLink>
                {phone ? <CallActions number={phone.number} who={c.name} /> : <p className="text-body text-text-tertiary">ยังไม่มีเบอร์</p>}
              </li>
            )
          })}
        </ul>
      </Dialog>
    </>
  )
}
