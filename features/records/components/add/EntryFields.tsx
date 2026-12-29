'use client'

import { forwardRef, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { CAR_TYPES } from '@/types'
import { cn } from '@/lib/cn'
import { Car } from '@/components/shop/Car'
import { Icon } from '@/components/ui/Icon'
import { TextInput } from '@/components/ui/TextInput'
import { describedBy, errorId, labelId } from '@/components/patterns/FormField'
import { useMoneyInput } from '@/components/patterns/fields'

// The parts of the บันทึก form that look like nothing else in the app: the plate, the amount,
// the parked cars to choose from, and the price with its quick prices.

/** Where a field says what is wrong: under it on phones, at the end of its label from 700px */
function FieldError({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <p id={errorId(id)} className={cn('flex items-center gap-1.5 text-body font-semibold text-danger-text', className)}>
      <Icon name="alert" size="sm" />
      {children}
    </p>
  )
}

// ── The plate, and the amount of an expense ──────────────────────────────────

// Label and box; from 700px what is known about the car stands at the right of the label
const ENTRY = 'grid grid-cols-1 content-start gap-y-1.5 md:gap-y-1 md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-4'
const ENTRY_LABEL = 'text-label max-md:text-on-wall-2 md:font-semibold'
const ENTRY_BOX = 'plate-entry rounded-md bg-plate text-entry text-on-plate has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-focus md:col-span-2 md:row-start-2'
// Always one line high, so the form under it does not move while a car is looked up
const ENTRY_NOTE = 'flex min-h-12 flex-wrap items-center gap-x-4 text-body text-on-wall-2 max-md:-mb-2 md:-my-3 md:min-w-0 md:justify-end md:text-on-floor-2'

export interface PlateEntryProps {
  id: string
  value: string
  onChange: (value: string) => void
  error: string | null
  /** What is known about the car, under the box */
  note: ReactNode
}

const PLATE_MAX = 20

export const PlateEntry = forwardRef<HTMLInputElement, PlateEntryProps>(function PlateEntry({ id, value, onChange, error, note }, ref) {
  const left = PLATE_MAX - value.length
  return (
    <div className={ENTRY}>
      <label id={labelId(id)} htmlFor={id} className={ENTRY_LABEL}>
        ป้ายทะเบียน
      </label>
      <div data-state={error ? 'invalid' : undefined} className={ENTRY_BOX}>
        <input
          ref={ref}
          id={id}
          size={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={PLATE_MAX}
          placeholder="กข 1234"
          aria-invalid={!!error || undefined}
          aria-describedby={describedBy(id, { error })}
          aria-required
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          // The label shows too when the browser brings the box into view
          className={cn('min-h-17 w-full scroll-mt-28 bg-transparent px-4 text-center outline-none placeholder:font-medium placeholder:text-text-tertiary md:min-h-16', value.length > 11 && 'text-title-lg')}
        />
      </div>
      <div className={ENTRY_NOTE}>
        {error ? <FieldError id={id} className="text-on-wall-danger md:text-danger-text">{error}</FieldError> : note}
        {left <= 10 && <span aria-live="polite">เหลือ {left} ตัวอักษร</span>}
      </div>
    </div>
  )
})

export interface AmountEntryProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error: string | null
}

export const AmountEntry = forwardRef<HTMLInputElement, AmountEntryProps>(function AmountEntry({ id, label, value, onChange, error }, ref) {
  const money = useMoneyInput(value, onChange)
  return (
    <div className={ENTRY}>
      <label id={labelId(id)} htmlFor={id} className={ENTRY_LABEL}>
        {label}
      </label>
      <div data-state={error ? 'invalid' : undefined} className={cn(ENTRY_BOX, 'flex items-center px-5')}>
        <span aria-hidden="true" className="text-title-lg font-medium">
          ฿
        </span>
        <input
          ref={ref}
          id={id}
          size={1}
          {...money}
          placeholder="0"
          aria-invalid={!!error || undefined}
          aria-describedby={describedBy(id, { error })}
          aria-required
          className="min-h-17 min-w-0 flex-1 scroll-mt-28 bg-transparent text-right tabular-nums outline-none placeholder:font-medium placeholder:text-text-tertiary md:min-h-16"
        />
      </div>
      {error ? (
        <div className={ENTRY_NOTE}>
          <FieldError id={id} className="text-on-wall-danger md:text-danger-text">
            {error}
          </FieldError>
        </div>
      ) : (
        <div className="h-1.5 md:hidden" />
      )}
    </div>
  )
})

// ── The six car types, parked ────────────────────────────────────────────────

export interface CarTypePickerProps {
  id: string
  value: string | null
  onChange: (value: string | null) => void
  error: string | null
  /** Two rows of three on every screen (a side panel); otherwise one row from 700px */
  narrow?: boolean
}

export function CarTypePicker({ id, value, onChange, error, narrow = false }: CarTypePickerProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const chosen = CAR_TYPES.findIndex((t) => t.id === value)

  function onKeyDown(e: KeyboardEvent, index: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    const last = CAR_TYPES.length - 1
    const next = step !== undefined ? (index + step + CAR_TYPES.length) % CAR_TYPES.length : e.key === 'Home' ? 0 : e.key === 'End' ? last : undefined
    if (next === undefined) return
    e.preventDefault()
    refs.current[next]?.focus()
    onChange(CAR_TYPES[next].id)
  }

  return (
    <div className="grid grid-cols-1 gap-1">
      <div
        id={id}
        role="radiogroup"
        aria-label="ประเภทรถ"
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy(id, { error })}
        className={cn('grid grid-cols-3 rounded-md bg-floor', !narrow && 'md:grid-cols-6 md:bg-road', error && 'outline-2 outline-danger')}
      >
        {CAR_TYPES.map((type, i) => (
          <button
            key={type.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={i === chosen}
            tabIndex={i === Math.max(chosen, 0) ? 0 : -1}
            // A second press takes the choice back
            onClick={() => onChange(i === chosen ? null : type.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'focus-ring relative grid min-h-19 min-w-0 content-center justify-items-center gap-1 px-0.5 py-1 text-center text-caption leading-tight transition-colors duration-150 [--focus-ring-offset:-5px]',
              // The lines painted between the bays
              'border-floor-line first:rounded-tl-md last:rounded-br-md',
              narrow
                ? 'nth-3:rounded-tr-md nth-4:rounded-bl-md not-nth-[3n+1]:border-l-2 nth-[n+4]:border-t-2'
                : 'max-md:nth-3:rounded-tr-md max-md:nth-4:rounded-bl-md max-md:not-nth-[3n+1]:border-l-2 max-md:nth-[n+4]:border-t-2 md:min-h-23 md:not-first:border-l-2 md:first:rounded-bl-md md:last:rounded-tr-md',
              i === chosen
                ? 'bg-primary font-semibold text-on-primary [--color-car-glass:var(--color-awning-dark)] [--color-car-shade:transparent] [--color-focus-ring:var(--color-on-action-primary)]'
                : 'text-car hover:bg-pave/50',
            )}
          >
            {!narrow && (
              <kbd aria-hidden="true" className={cn('absolute top-1 left-1.5 hidden font-sans mouse:block', i !== chosen && 'text-on-floor-2')}>
                {i + 1}
              </kbd>
            )}
            <Car type={type.name} className="h-auto w-18 max-w-full md:w-16" />
            <span className={i === chosen ? undefined : 'text-on-floor'}>{type.name}</span>
          </button>
        ))}
      </div>
      {error && <FieldError id={id}>{error}</FieldError>}
    </div>
  )
}

// ── The price ────────────────────────────────────────────────────────────────

export interface PriceEntryProps {
  id: string
  label?: string
  value: string
  onChange: (value: string) => void
  /** One tap instead of typing; none until the car type is known */
  quick: readonly number[]
  error: string | null
  className?: string
}

export const PriceEntry = forwardRef<HTMLInputElement, PriceEntryProps>(function PriceEntry({ id, label = 'ราคา', value, onChange, quick, error, className }, ref) {
  const money = useMoneyInput(value, onChange)
  const at = value === '' ? -1 : quick.indexOf(Number(value))

  /** ↓ and ↑ walk through the quick prices without leaving the box */
  function onKeyDown(e: KeyboardEvent) {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || quick.length === 0) return
    e.preventDefault()
    const next = e.key === 'ArrowDown' ? at + 1 : at < 0 ? quick.length - 1 : at - 1
    onChange(String(quick[(next + quick.length) % quick.length]))
  }

  return (
    <div className={cn('relative grid grid-cols-1 content-start gap-1', className)}>
      <label id={labelId(id)} htmlFor={id} className="justify-self-start text-label text-text-secondary">
        {label}
      </label>
      <div className={cn('grid gap-2', quick.length > 0 ? 'grid-cols-[1fr_1.4fr]' : 'grid-cols-1')}>
        <TextInput
          ref={ref}
          id={id}
          {...money}
          onKeyDown={onKeyDown}
          placeholder="0"
          invalid={!!error}
          aria-describedby={describedBy(id, { error })}
          aria-required
          prefix={<span className="text-heading font-normal">฿</span>}
          className="min-h-13"
          // Its line is tall enough by itself; with padding the box would outgrow the quick prices
          inputClassName="py-0! text-right text-money-input tabular-nums"
        />
        {quick.length > 0 && (
          <div role="group" aria-label="ราคาด่วน" data-enter-skip="" className="flex gap-2">
            {quick.map((price, i) => (
              <button
                key={price}
                type="button"
                aria-pressed={i === at}
                onClick={() => onChange(String(price))}
                className={cn(
                  'press focus-ring min-h-13 min-w-0 flex-1 rounded-md border px-1 text-body font-semibold',
                  i === at ? 'border-primary bg-primary-subtle text-link inset-ring inset-ring-primary' : 'border-border-strong bg-surface text-text hover:bg-surface-2',
                )}
              >
                {price.toLocaleString('en-US')} <span className="sr-only">บาท</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {error && (
        <FieldError id={id} className="md:absolute md:top-0 md:right-0">
          {error}
        </FieldError>
      )}
    </div>
  )
})
