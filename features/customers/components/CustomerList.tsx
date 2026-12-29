'use client'

import type { KeyboardEvent, MouseEvent } from 'react'
import { Plate } from '@/components/shop/Plate'
import { showPlate } from '@/components/shop/plate-text'
import { AppLink } from '@/components/ui/AppLink'
import { cn } from '@/lib/cn'
import { formatPhone, phoneFor, vehiclesFor, type SearchMatch, type SearchResult } from '../logic'
import { CallIcons } from './CallButton'
import { CARS_CELL, ColumnHeads, NUMBER_CELL, REACH, ROW, STACK, WHOLE_LINE } from './CustomersFrame'

// Everybody in the book: the name, the first cars and the number to call. On phones a name opens
// the customer's page. Where there is room beside the names it shows the customer there, and the
// arrow keys go through the names.

/** Cars shown of each customer; the rest are counted */
const CARS_SHOWN = 2

/** "ตรงกับเบอร์ 080-000-0001" (AC-02-1..3). A name that matches can be seen already */
export function matchText(match: SearchMatch | null): string | null {
  if (!match || match.field === 'name') return null
  return match.field === 'phone' ? `ตรงกับเบอร์ ${match.value}` : `ตรงกับทะเบียน ${showPlate(match.value)}`
}

const nameButtons = () => [...document.querySelectorAll<HTMLElement>('[data-customer]')]

/** The button of this customer in the names */
export const nameOf = (id: string) => nameButtons().find((n) => n.dataset.customer === id)

export interface CustomerListProps {
  results: readonly SearchResult[]
  /** There is room for the customer beside the names */
  beside: boolean
  /** The one who stands there */
  shown: string | null
  /** Phones: a customer's page is about to open */
  onOpen: (e: MouseEvent<HTMLAnchorElement>) => void
  onPick: (id: string, how: 'pointer' | 'enter' | 'arrow') => void
}

export function CustomerList({ results, beside, shown, onOpen, onPick }: CustomerListProps) {
  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const names = nameButtons()
    const next = names[names.indexOf(e.currentTarget) + (e.key === 'ArrowDown' ? 1 : -1)]
    if (!next) return
    next.focus()
    onPick(next.dataset.customer!, 'arrow')
  }

  return (
    <>
      <ColumnHeads />
      <ul aria-label="รายชื่อลูกค้า">
        {results.map(({ customer, match }) => {
          const chosen = customer.id === shown
          const phone = phoneFor(customer, match)
          const cars = vehiclesFor(customer, match)
          const why = matchText(match)
          const name = {
            // The whole row is the button; the focus ring goes around all of it. A row reached with
            // the keyboard stops below the heads of the columns
            className:
              'block w-full scroll-mt-18 scroll-mb-18 text-left outline-none after:absolute after:inset-0 focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-focus',
            children: customer.name,
          }
          return (
            <li key={customer.id} className={cn(ROW, 'hover:bg-surface-2', chosen && 'md:bg-primary-subtle!')}>
              <div className={STACK}>
                {/* Never cut: two branches of one name differ at the end */}
                <div className={cn(WHOLE_LINE, 'text-subheading wrap-anywhere text-text md:@min-[40rem]:row-start-1', !why && 'md:@min-[40rem]:row-span-2')}>
                  {beside ? (
                    <button type="button" data-customer={customer.id} aria-pressed={chosen} onClick={(e) => onPick(customer.id, e.detail === 0 ? 'enter' : 'pointer')} onKeyDown={onKeyDown} {...name} />
                  ) : (
                    <AppLink href={`/customers/${customer.id}`} onClick={onOpen} {...name} />
                  )}
                </div>
                <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-text-secondary', CARS_CELL)}>
                  {cars.length === 0 && 'ยังไม่มีรถ'}
                  {cars.slice(0, CARS_SHOWN).map((v) => (
                    <span key={v.id} className="contents">
                      <Plate plate={v.plate} size="sm" className="min-w-18" />{' '}
                    </span>
                  ))}
                  {cars.length > CARS_SHOWN && <span className="whitespace-nowrap">+{cars.length - CARS_SHOWN} คัน</span>}
                </p>
                <p
                  className={cn(
                    'text-body text-text-secondary tabular-nums',
                    NUMBER_CELL,
                    // Said on the next line already, where that stands under it
                    match?.field === 'phone' && 'hidden md:@min-[32rem]:block',
                  )}
                >
                  {phone ? formatPhone(phone.number) : 'ยังไม่มีเบอร์'}
                </p>
                {why && <p className={cn(WHOLE_LINE, 'text-body font-semibold text-link tabular-nums md:@min-[40rem]:col-start-1 md:@min-[40rem]:row-start-2 md:@min-[40rem]:text-caption')}>{why}</p>}
              </div>
              {phone && <CallIcons number={phone.number} who={customer.name} className={REACH} />}
            </li>
          )
        })}
      </ul>
    </>
  )
}
