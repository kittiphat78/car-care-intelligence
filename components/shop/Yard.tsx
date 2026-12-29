import type { CSSProperties, MouseEvent } from 'react'
import { cn } from '@/lib/cn'
import { Car } from './Car'
import { ShopProp } from './EmptyBay'
import { showPlate } from './plate-text'

// The cars of the day, parked: in the bays of the yard on phones, along the kerb on wide
// screens. A picture of the list next to it, which says the same in words, so it is hidden from
// screen readers and the keyboard; a tap or click on a car is a short cut to its row.

export interface ParkedCar {
  id: string
  plate: string
  type: string | null | undefined
  /** Not paid yet: the car is orange */
  due: boolean
}

interface ParkedProps {
  /** Oldest first */
  cars: readonly ParkedCar[]
  onOpen?: (id: string) => void
  className?: string
}

/** Fifteen bays at most (three lines): on a busier day the oldest cars make room */
const MAX_BAYS = 15
// A number longer than a real plate is cut short here; the list next to it says all of it
const CHIP = 'block max-w-full truncate rounded bg-plate text-caption font-semibold text-on-plate ring-1 ring-plate-ring'

/** A click on the picture must not take the keyboard's place with it */
const keepFocus = (e: MouseEvent) => e.preventDefault()

function Parked({ car, onOpen, carClass, chipClass, className }: { car: ParkedCar; onOpen?: (id: string) => void; carClass: string; chipClass: string; className: string }) {
  const inside = (
    <>
      <Car type={car.type} className={cn('h-auto w-full', carClass)} />
      <span className={cn(CHIP, chipClass)}>{showPlate(car.plate)}</span>
    </>
  )
  const look = cn(className, car.due ? 'text-car-due' : 'text-car')
  if (!onOpen) return <span className={look}>{inside}</span>
  return (
    <button type="button" tabIndex={-1} onMouseDown={keepFocus} onClick={() => onOpen(car.id)} className={look}>
      {inside}
    </button>
  )
}

/**
 * Bays painted on the concrete, four in a line. From nine cars on there are five, from one edge
 * of the screen to the other, so that a whole plate still fits under each car (the page's margin,
 * 20px, is taken back). Free bays hold the shop's things.
 */
export function Yard({ cars, onOpen, className }: ParkedProps) {
  const per = cars.length > 8 ? 5 : 4
  const hidden = cars.length > MAX_BAYS ? cars.length - (MAX_BAYS - 1) : 0
  const shown = hidden ? cars.slice(hidden) : cars
  const taken = shown.length + (hidden ? 1 : 0)
  const total = Math.max(per, Math.ceil(taken / per) * per)
  const bay = (i: number) =>
    cn(
      'grid h-17 min-w-0 content-end justify-items-center gap-1 border-floor-line pb-2',
      per === 5 ? 'px-0.5' : 'px-1',
      (per === 4 || i % per !== 0) && 'border-l-2',
      per === 4 && (i + 1) % per === 0 && 'border-r-2',
      i >= per && 'border-t-2',
    )
  return (
    <div aria-hidden="true" className={cn('grid', per === 5 ? '-mx-5 grid-cols-5' : 'grid-cols-4', className)}>
      {hidden > 0 && <span className={cn(bay(0), 'content-center! text-body font-semibold text-on-floor')}>+{hidden} คัน</span>}
      {shown.map((car, i) => (
        <Parked key={car.id} car={car} onOpen={onOpen} className={bay(i + (hidden ? 1 : 0))} carClass="max-w-20" chipClass={per === 5 ? 'px-0.5' : 'px-1'} />
      ))}
      {Array.from({ length: total - taken }, (_, i) => (
        <span key={i} className={bay(taken + i)}>
          <ShopProp index={taken + i} className="mb-1 w-10 text-prop" />
        </span>
      ))}
    </div>
  )
}

/**
 * Along the kerb, the newest nearest the shop. Eight share the width; more move closer together,
 * and the oldest that would not fit are left out (a second line, cut off by the road).
 */
export function Queue({ cars, onOpen, className }: ParkedProps) {
  const close = cars.length > 8
  return (
    <div
      aria-hidden="true"
      style={{ '--cars': Math.max(8, cars.length) } as CSSProperties}
      className={cn('flex flex-row-reverse flex-wrap content-start overflow-hidden', className)}
    >
      {[...cars].reverse().map((car) => (
        <Parked
          key={car.id}
          car={car}
          onOpen={onOpen}
          className={cn('grid h-29 min-w-0 flex-[0_0_max(4.75rem,calc(100%/var(--cars)))] content-start justify-items-center gap-1', close ? 'px-0.5' : 'px-1.5')}
          carClass="max-w-32"
          chipClass={close ? 'px-1' : 'px-1.5'}
        />
      ))}
    </div>
  )
}
