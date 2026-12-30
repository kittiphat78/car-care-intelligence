'use client'

import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon, type IconName } from './Icon'
import { SEGMENT_TRACK, segmentOption } from './segment'

// One radiogroup for every "pick one of these" (replaces 5 hand-made versions, TD-08):
// segment: two or three short options on one track (period, job, payment)
// chip: buttons that wrap onto more lines (expense shortcuts, filters)
// tile: larger buttons in a grid

export type ChoiceTone = 'primary' | 'wash' | 'polish' | 'success' | 'warning' | 'danger'

export interface ChoiceOption<V extends string> {
  value: V
  label: ReactNode
  /** Second line, tile variant only */
  description?: ReactNode
  icon?: IconName
  /** A small picture left of the text, tile variant only */
  picture?: ReactNode
  disabled?: boolean
  /** Overrides the group's tone for this option (e.g. ล้างรถ = wash, ขัดสี = polish) */
  tone?: ChoiceTone
}

// Selected = light green, a 2px edge and a ✓ (never colour alone)
const SELECTED: Record<ChoiceTone, string> = {
  primary: 'aria-checked:bg-primary-subtle aria-checked:border-primary aria-checked:text-link',
  wash: 'aria-checked:bg-wash-subtle aria-checked:border-wash aria-checked:text-wash',
  polish: 'aria-checked:bg-polish-subtle aria-checked:border-polish aria-checked:text-polish',
  success: 'aria-checked:bg-success-subtle aria-checked:border-success aria-checked:text-success-text',
  warning: 'aria-checked:bg-warning-subtle aria-checked:border-warning aria-checked:text-warning-text',
  danger: 'aria-checked:bg-danger-subtle aria-checked:border-danger aria-checked:text-danger-text',
}

// Tile with an icon: the icon sits in a small square left of the text
const ICON_TILE: Record<ChoiceTone, string> = {
  primary: 'bg-primary-subtle text-link',
  wash: 'bg-wash-subtle text-wash',
  polish: 'bg-polish-subtle text-polish',
  success: 'bg-success-subtle text-success-text',
  warning: 'bg-warning-subtle text-warning-text',
  danger: 'bg-danger-subtle text-danger-text',
}

const GRID_COLUMNS: Record<number, string> = {
  1: 'grid grid-cols-1',
  2: 'grid grid-cols-2',
  3: 'grid grid-cols-3',
  4: 'grid grid-cols-2 md:grid-cols-4',
}

export interface ChoiceGroupProps<V extends string> {
  /** Accessible name of the group; use labelledBy when a visible label exists */
  label?: string
  labelledBy?: string
  describedBy?: string
  options: ReadonlyArray<ChoiceOption<V>>
  value: V | null
  onChange: (value: V | null) => void
  variant?: 'chip' | 'tile' | 'segment'
  tone?: ChoiceTone
  /** Pressing the selected option again clears it (car type, brand) */
  clearable?: boolean
  /** Without the ✓: for chips that must not move when one is chosen (the thick edge and bold text stay) */
  tick?: boolean
  /** Grid with N columns instead of wrapping */
  columns?: 1 | 2 | 3 | 4
  invalid?: boolean
  className?: string
}

export function ChoiceGroup<V extends string>({
  label,
  labelledBy,
  describedBy,
  options,
  value,
  onChange,
  variant = 'chip',
  tone = 'primary',
  clearable = false,
  tick = true,
  columns,
  invalid = false,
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
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      className={cn(variant === 'segment' ? SEGMENT_TRACK : cn(columns ? GRID_COLUMNS[columns] : 'flex flex-wrap', 'gap-2'), className)}
    >
      {options.map((option, index) => {
        const checked = option.value === value
        const iconTile = variant === 'tile' && !!option.icon
        const pictureTile = variant === 'tile' && !!option.picture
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
                    'press focus-ring inline-flex items-center justify-center rounded-md border bg-surface text-text',
                    'hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50',
                    // The thick edge of a picture tile is drawn inside, so the picture stays where it is
                    pictureTile ? 'aria-checked:inset-ring aria-checked:inset-ring-primary' : 'aria-checked:border-2 aria-checked:font-semibold',
                    invalid && !value ? 'border-2 border-danger-text' : 'border-border-strong',
                    variant === 'chip'
                      ? 'min-h-12 gap-1.5 px-3.5 text-body mouse:min-h-11'
                      : pictureTile
                        ? 'min-h-20 flex-wrap justify-start! gap-x-3.5 gap-y-1 px-3.5 py-2.5 text-left text-body-lg'
                        : iconTile
                          ? 'min-h-18 justify-start gap-2.5 p-2 px-3 text-left text-body'
                          : 'min-h-18 flex-col gap-0.5 p-2 text-body',
                    SELECTED[option.tone ?? tone],
                  )
            }
          >
            {iconTile && (
              <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-md', ICON_TILE[option.tone ?? tone])}>
                <Icon name={option.icon!} size="lg" />
              </span>
            )}
            {pictureTile && <span className="shrink-0">{option.picture}</span>}
            {/* Beside a picture the text takes what is left; with large text it goes below */}
            <span className={cn('grid min-w-0', iconTile || pictureTile ? 'justify-items-start' : 'justify-items-center', pictureTile && 'flex-[1_1_8rem]')}>
              <span className={cn('inline-flex items-center gap-1.5', pictureTile && 'font-semibold')}>
                {checked && tick && variant !== 'segment' && <Icon name="check" size="sm" data-testid="choice-check" />}
                {option.icon && !iconTile && <Icon name={option.icon} size="md" />}
                <span>{option.label}</span>
              </span>
              {variant === 'tile' && option.description && (
                <span className={cn('font-normal', pictureTile ? 'text-body text-balance' : 'text-caption', !checked && (pictureTile ? 'text-text-secondary' : 'text-text-tertiary'))}>{option.description}</span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
