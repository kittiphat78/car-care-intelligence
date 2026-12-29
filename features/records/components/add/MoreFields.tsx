'use client'

import { forwardRef, useState } from 'react'
import { CAR_BRANDS } from '@/types'
import { cn } from '@/lib/cn'
import { Combobox } from '@/components/ui/Combobox'
import { TextInput } from '@/components/ui/TextInput'
import { FormField, describedBy } from '@/components/patterns/FormField'
import type { FieldError } from '../../editor'
import { SimilarNames } from '../SimilarNames'

// Whose car, its brand and the note: the same three boxes on บันทึก and where a record is edited.

export interface CustomerBoxProps {
  id: string
  value: string
  onChange: (name: string) => void
  /** Names to pick from, best first */
  options: readonly string[]
  /** The last few names used on this phone, one tap each */
  quick: readonly string[]
  /** Names on records, for "มีชื่อคล้ายกัน" */
  known: readonly string[]
  onFocus?: () => void
  error: string | null
}

export const CustomerBox = forwardRef<HTMLInputElement, CustomerBoxProps>(function CustomerBox({ id, value, onChange, options, quick, known, onFocus, error }, ref) {
  return (
    <FormField id={id} label="ลูกค้า" error={error} length={{ value: value.length, max: 50 }}>
      <Combobox
        ref={ref}
        id={id}
        options={options}
        value={value}
        onChange={onChange}
        onFocus={onFocus}
        maxLength={50}
        placeholder="ชื่อลูกค้าหรือเต็นท์"
        invalid={!!error}
        aria-describedby={describedBy(id, { error })}
      />
      {/* One tap on a phone, where opening the list brings up the keyboard */}
      {quick.length > 0 && (
        <div role="group" aria-label="ลูกค้าล่าสุด" data-enter-skip="" className="mt-1 flex flex-wrap gap-2 md:hidden">
          {quick.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={value === name}
              onClick={() => onChange(value === name ? '' : name)}
              className={cn(
                'press focus-ring min-h-12 max-w-full rounded-md border px-3 text-left text-body wrap-anywhere',
                value === name ? 'border-primary bg-primary-subtle font-semibold text-link inset-ring inset-ring-primary' : 'border-border-strong bg-surface text-text',
              )}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <SimilarNames value={value} known={known} onPick={onChange} className="mt-1" />
    </FormField>
  )
})

const BRAND_NAMES = CAR_BRANDS.map((b) => b.name)
const brandNamed = (text: string) => CAR_BRANDS.find((b) => b.name === text.trim().toUpperCase()) ?? null

/**
 * The brand is typed in a box, but only one of the list can be saved. `kept` is a stored brand
 * the list does not know: it shows, and stays on the record unless another one is chosen.
 */
export function useBrandBox(id: string, brand: string | null, setBrand: (brand: string | null) => void, kept = '') {
  /** What is being typed; null: the box shows the chosen brand */
  const [text, setText] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const shown = text ?? CAR_BRANDS.find((b) => b.id === brand)?.name ?? kept
  const unknown = brand === null && shown.trim() !== '' && shown !== kept
  const error: FieldError = { id, label: 'ยี่ห้อ', message: 'ไม่มียี่ห้อนี้ในรายการ' }

  return {
    id,
    shown,
    /** What stops the save; the box itself says so once it is left */
    error: unknown ? error : null,
    wrong: unknown && !busy,
    emptyText: error.message,
    type(next: string) {
      setText(next)
      setBrand(brandNamed(next)?.id ?? null)
    },
    focus: () => setBusy(true),
    /** Leaving the box: what can only mean one brand is that brand */
    leave() {
      setBusy(false)
      if (unknown) {
        const q = shown.trim().toUpperCase()
        const matching = CAR_BRANDS.filter((b) => b.name.includes(q))
        if (matching.length !== 1) return
        setBrand(matching[0].id)
      }
      setText(null)
    },
    reset: () => setText(null),
  }
}

export function BrandBox({ box }: { box: ReturnType<typeof useBrandBox> }) {
  return (
    <FormField id={box.id} label="ยี่ห้อ" error={box.wrong ? box.emptyText : null}>
      <Combobox
        id={box.id}
        options={BRAND_NAMES}
        value={box.shown}
        onChange={box.type}
        onFocus={box.focus}
        onLeave={box.leave}
        listOnly
        emptyText={box.emptyText}
        placeholder="ไม่ระบุก็ได้"
        invalid={box.wrong}
        aria-describedby={describedBy(box.id, { error: box.wrong })}
      />
    </FormField>
  )
}

export function NoteBox({ id, value, onChange, error }: { id: string; value: string; onChange: (note: string) => void; error: string | null }) {
  return (
    <FormField id={id} label="หมายเหตุ" error={error} length={{ value: value.length, max: 200 }}>
      <TextInput
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={200}
        placeholder="ไม่ระบุก็ได้"
        autoComplete="off"
        enterKeyHint="done"
        invalid={!!error}
        aria-describedby={describedBy(id, { error })}
      />
    </FormField>
  )
}
