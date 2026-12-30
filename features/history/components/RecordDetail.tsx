import { useEffect, useId, useRef } from 'react'
import { IconButton } from '@/components/ui/Button'
import { EditActions, EditFields, EditQuestions, EditTitle } from '@/features/records/components/edit/EditParts'
import { SendStatus } from '@/features/records/components/RecordRow'
import type { EditTarget } from '@/features/records/editor'
import { useOutbox, type ShownExpense, type ShownRecord } from '@/features/records/outbox'
import { useEditForm } from '@/features/records/useEditForm'

// One row in the card beside the list (from 700px), to look at and to change in place. Phones
// open the same form as a sheet (EditRecordDialog).

export interface RecordDetailProps {
  target: EditTarget
  /** Opened with the keyboard: the focus moves here from the row */
  focus: boolean
  /** Whether it holds changes that are not saved */
  onDirty: (dirty: boolean) => void
  onClose: () => void
  onChanged: () => void
}

export function RecordDetail({ target, focus, onDirty, onClose, onChanged }: RecordDetailProps) {
  const id = useId()
  const ref = useRef<HTMLElement>(null)
  const rowId = target.row.id
  useEffect(() => {
    if (focus) ref.current?.focus()
  }, [focus, rowId])

  const { outbox, updated_at } = target.row as ShownRecord | ShownExpense
  // An edit of this very version: on its way, or saved with the list still loading the new copy.
  // The card waits for that copy. Open to taps before, it lost them when the copy came
  const { changes } = useOutbox()
  const saving = outbox !== undefined || changes.some((c) => c.kind === 'update' && c.before.id === rowId && (c.before.updated_at ?? null) === (updated_at ?? null))
  return (
    <section ref={ref} tabIndex={-1} aria-labelledby={id} data-edit-card="" className="outline-none">
      <div className="flex items-start gap-3">
        <h2 id={id} className="min-w-0 flex-1 text-heading">
          <EditTitle target={target} />
        </h2>
        <IconButton icon="x" aria-label="ปิดรายละเอียด" onClick={onClose} className="-mr-2" />
      </div>
      {/* A new form for another row and for a newer copy of this one: after a save it shows what
          was saved, and after one that failed what was there before */}
      <CardForm key={`${rowId}:${updated_at ?? ''}:${saving}`} target={target} saving={saving} sending={outbox !== undefined} onDirty={onDirty} onSaved={() => ref.current?.focus({ preventScroll: true })} onChanged={onChanged} />
    </section>
  )
}

function CardForm({ target, saving, sending, onDirty, onSaved, onChanged }: { target: EditTarget; saving: boolean; sending: boolean; onDirty: (dirty: boolean) => void; onSaved: () => void; onChanged: () => void }) {
  // It stays open after a save, with the keyboard still in it; a deleted row takes the card along
  const form = useEditForm(target, { onDone: onSaved, onChanged })
  const { dirty } = form
  useEffect(() => {
    onDirty(dirty)
    return () => onDirty(false)
  }, [dirty, onDirty])
  return (
    <>
      <div inert={saving} className="mt-3">
        <EditFields form={form} note={sending && <SendStatus status="sending" />} />
      </div>
      {/* In reach while the fields scroll under it */}
      <div inert={saving} className="sticky -bottom-4 z-10 -mx-3 mt-3 -mb-4 rounded-b-xl border-t border-border bg-surface px-3 py-3 2xl:-mx-5 2xl:px-5 pc-short:-bottom-3 pc-short:-mb-3 pc-short:py-2">
        <EditActions form={form} />
      </div>
      <EditQuestions form={form} />
    </>
  )
}
