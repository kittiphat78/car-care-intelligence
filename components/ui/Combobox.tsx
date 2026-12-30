'use client'

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from './Icon'
import { TextInput } from './TextInput'

// A text box with a list to pick from (WAI-ARIA combobox). A tap or a click opens the list, so
// picking needs no typing; typing narrows it. With the keyboard it opens with ↓ or by typing,
// never just because the focus passes by. The list goes above the box where there is no room
// under it (the keyboard of a phone is up).

/** Enough to scroll through; typing finds the rest */
const MAX_SHOWN = 50
const LIST_HEIGHT = 264

const plain = (s: string) => s.toLowerCase().replace(/\s+/g, '')

/** Options with `typed` in them, the ones that start with it first */
export function matchOptions(options: readonly string[], typed: string): string[] {
  const q = plain(typed)
  if (!q) return options.slice(0, MAX_SHOWN)
  const starts: string[] = []
  const holds: string[] = []
  for (const o of options) {
    const at = plain(o).indexOf(q)
    if (at === 0) starts.push(o)
    else if (at > 0) holds.push(o)
  }
  return [...starts, ...holds].slice(0, MAX_SHOWN)
}

export interface ComboboxProps {
  id: string
  /** What the list offers, best first */
  options: readonly string[]
  value: string
  onChange: (text: string) => void
  /** The focus left the box */
  onLeave?: () => void
  onFocus?: () => void
  /** Only what is in the list is allowed: the best match is marked while typing, and Enter takes it */
  listOnly?: boolean
  /** Shown instead of the list when nothing matches */
  emptyText?: string
  placeholder?: string
  maxLength?: number
  invalid?: boolean
  'aria-describedby'?: string
}

export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(
  { id, options, value, onChange, onLeave, onFocus, listOnly = false, emptyText, placeholder, maxLength, invalid, ...aria },
  ref,
) {
  const input = useRef<HTMLInputElement>(null)
  useImperativeHandle(ref, () => input.current!)
  const list = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  /** Typed since the list opened: until then it offers everything, whatever is in the box */
  const [typed, setTyped] = useState(false)
  const [active, setActive] = useState(-1)
  const [place, setPlace] = useState({ up: false, max: LIST_HEIGHT })

  const shown = useMemo(() => matchOptions(options, typed ? value : ''), [options, typed, value])
  const picked = typed && shown.length === 1 && shown[0] === value
  const nothing = shown.length === 0
  const visible = open && !picked && (!nothing || (!!emptyText && value.trim() !== ''))
  const listId = `${id}-list`
  const optionId = (i: number) => `${id}-option-${i}`

  useEffect(() => {
    if (!visible) return
    const view = window.visualViewport
    const measure = () => {
      const box = input.current?.parentElement?.getBoundingClientRect()
      if (!box) return
      const top = view?.offsetTop ?? 0
      const below = top + (view?.height ?? window.innerHeight) - box.bottom - 12
      const above = box.top - top - 12
      const up = below < Math.min(LIST_HEIGHT, 200) && above > below
      setPlace({ up, max: Math.max(96, Math.min(LIST_HEIGHT, up ? above : below)) })
    }
    measure()
    view?.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, { passive: true })
    return () => {
      view?.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure)
    }
  }, [visible])

  useEffect(() => {
    if (!visible || active < 0) return
    const row = list.current?.children[active] as HTMLElement | undefined
    row?.scrollIntoView?.({ block: 'nearest' })
  }, [visible, active])

  function show() {
    if (open) return
    setOpen(true)
    setTyped(false)
    setActive(-1)
  }

  function pick(option: string) {
    onChange(option)
    setOpen(false)
    setActive(-1)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!visible) {
        show()
        if (options.length) setActive(e.key === 'ArrowDown' ? 0 : Math.min(options.length, MAX_SHOWN) - 1)
      } else if (shown.length) {
        const step = e.key === 'ArrowDown' ? 1 : -1
        setActive((i) => (i < 0 ? (step > 0 ? 0 : shown.length - 1) : (i + step + shown.length) % shown.length))
      }
    } else if (e.key === 'Escape' && visible) {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    } else if (e.key === 'Enter' && visible && shown[active]) {
      // The form then moves on to the next field
      pick(shown[active])
    }
  }

  return (
    <div className="relative">
      <TextInput
        ref={input}
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible && !nothing}
        aria-controls={listId}
        aria-activedescendant={visible && active >= 0 ? optionId(active) : undefined}
        aria-describedby={aria['aria-describedby']}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="next"
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        invalid={invalid}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setTyped(true)
          setActive(listOnly && e.target.value.trim() ? 0 : -1)
        }}
        onClick={show}
        onFocus={onFocus}
        onBlur={() => {
          setOpen(false)
          onLeave?.()
        }}
        onKeyDown={onKeyDown}
        suffix={<Icon name="chevron-down" className="pointer-events-none text-text-tertiary" />}
      />
      {visible && (
        <div
          // Pressing in the list keeps the focus (and a phone's keyboard) in the box
          onMouseDown={(e) => e.preventDefault()}
          style={{ maxHeight: place.max }}
          className={cn('absolute inset-x-0 z-20 overflow-y-auto overscroll-contain rounded-md border border-border-strong bg-surface py-1 shadow-elevation-2', place.up ? 'bottom-full mb-1' : 'top-full mt-1')}
        >
          {nothing ? (
            <p role="status" className="px-3 py-2.5 text-body text-text-secondary">
              {emptyText}
            </p>
          ) : (
            <ul ref={list} id={listId} role="listbox" aria-labelledby={`${id}-label`}>
              {shown.map((option, i) => (
                <li
                  key={option}
                  id={optionId(i)}
                  role="option"
                  aria-selected={option === value}
                  onClick={(e) => {
                    pick(option)
                    // With a finger: put the keyboard of the phone away, the choice is made
                    if ((e.nativeEvent as PointerEvent).pointerType === 'touch') input.current?.blur()
                  }}
                  className={cn(
                    'flex min-h-12 cursor-pointer items-center gap-2 px-3 py-1.5 text-body wrap-anywhere text-text hover:bg-surface-2 mouse:min-h-10',
                    option === value && 'font-semibold',
                    i === active && 'bg-primary-subtle',
                  )}
                >
                  <span className="min-w-0 flex-1">{option}</span>
                  {option === value && <Icon name="check" size="sm" />}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
})
