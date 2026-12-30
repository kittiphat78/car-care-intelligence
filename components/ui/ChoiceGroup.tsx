'use client'

import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon, type IconName } from './Icon'
import { SEGMENT_TRACK, segmentOption } from './segment'

// One radiogroup for every "pick one of these" (replaces 5 hand-made versions, TD-08):
// segment: two or three short options on one track (period, job, payment)
// chip: buttons that wrap onto more lines (expense shortcuts, filters)
// tile: a wide button with a small picture and two lines of text (the Excel files)

export interface ChoiceOption<V extends string> {
  value: V
  label: ReactNode
  /** Second line, tile variant only */
  description?: ReactNode
  icon?: IconName
  /** A small picture left of the text, tile variant only */
  picture?: ReactNode
  disabled?: boolean
}

const GRID_COLUMNS = { 1: 'grid grid-cols-1', 3: 'grid grid-cols-3' } as const

export interface ChoiceGroupProps<V extends string> {
  /** Accessible name of the group; use labelledBy when a visible label exists */
  label?: string
  labelledBy?: string
  options: ReadonlyArray<ChoiceOption<V>>
  value: V | null
  onChange: (value: V | null) => void
  variant?: 'chip' | 'tile' | 'segment'
  /** Pressing the selected option again clears it (car type) */
  clearable?: boolean
  /** Without the ✓: for chips that must not move when one is chosen (the thick edge and bold text stay) */
  tick?: boolean
  /** Grid with N columns instead of wrapping */
  columns?: keyof typeof GRID_COLUMNS
  className?: string
}

export function ChoiceGroup<V extends string>({
  label,
  labelledBy,
  options,
  value,
  onChange,
  variant = 'chip',
  clearable = false,
  tick = true,
  columns,
  className,
}: ChoiceGroupProps<V>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0)
  const selectedIndex = options.findIndex((o) => o.value === value)
  // Roving tabindex: Tab enters on the selected option, or the first one
  const tabStop = selectedIndex >= 0 && !options[selectedIndex].disabled ? selectedIndex : enabled[0]

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    let next: number | undefined
    if (step !== undefined) {
      const at = enabled.indexOf(index)
      next = enabled[(at + step + enabled.length) % enabled.length]
    } else if (e.key === 'Home') next = enabled[0]
    else if (e.key === 'End') next = enabled[enabled.length - 1]
    if (next === undefined) return
    e.preventDefault()
    refs.current[next]?.focus()
    onChange(options[next].value)
  }

  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className={cn(variant === 'segment' ? SEGMENT_TRACK : cn(columns ? GRID_COLUMNS[columns] : 'flex flex-wrap', 'gap-2'), className)}
    >
      {options.map((option, index) => {
        const checked = option.value === value
        const tile = variant === 'tile'
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={option.disabled}
            tabIndex={index === tabStop ? 0 : -1}
            data-state={checked ? 'selected' : undefined}
            onClick={() => onChange(checked && clearable ? null : option.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={
              variant === 'segment'
                ? segmentOption(checked)
                : cn(
                    'press focus-ring inline-flex items-center rounded-md border border-border-strong bg-surface text-text',
                    'hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50',
                    // Selected = light green, a 2px edge and a ✓ (never colour alone)
                    'aria-checked:border-primary aria-checked:bg-primary-subtle aria-checked:text-link',
                    // The thick edge of a tile is drawn inside, so its picture stays where it is
                    tile
                      ? 'min-h-20 flex-wrap gap-x-3.5 gap-y-1 px-3.5 py-2.5 text-left text-body-lg aria-checked:inset-ring aria-checked:inset-ring-primary'
                      : 'min-h-12 justify-center gap-1.5 px-3.5 text-body aria-checked:border-2 aria-checked:font-semibold mouse:min-h-11',
                  )
            }
          >
            {tile && <span className="shrink-0">{option.picture}</span>}
            {/* Beside a picture the text takes what is left; with large text it goes below */}
            <span className={cn('grid min-w-0', tile ? 'flex-[1_1_8rem] justify-items-start' : 'justify-items-center')}>
              <span className={cn('inline-flex items-center gap-1.5', tile && 'font-semibold')}>
                {checked && tick && variant !== 'segment' && <Icon name="check" size="sm" data-testid="choice-check" />}
                {option.icon && <Icon name={option.icon} size="md" />}
                <span>{option.label}</span>
              </span>
              {tile && option.description && <span className={cn('text-body font-normal text-balance', !checked && 'text-text-secondary')}>{option.description}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
