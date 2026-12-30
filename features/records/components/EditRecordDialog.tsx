'use client'

import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Dialog } from '@/components/ui/Dialog'
import { liveUrlWith, pushUrl } from '@/lib/url-state'
import type { EditTarget } from '../editor'
import { useEditForm } from '../useEditForm'
import { DiscardQuestion, EditActions, EditFields, EditQuestions, EditTitle } from './edit/EditParts'

// A saved row, opened over the page: from below on phones, at the right edge from 700px. It
// lives in the URL (useEditParam), so the back button closes it.

export interface EditRecordDialogProps {
  target: EditTarget | null
  onClose: () => void
  /** The database holds something else than the page shows: load it again */
  onChanged: () => void
}

export function EditRecordDialog({ target, onClose, onChanged }: EditRecordDialogProps) {
  /** The row while it holds changes that are not saved: the back button takes `target` away, not those */
  const [unsaved, setUnsaved] = useState<EditTarget | null>(null)
  const named = useSearchParams()?.has('edit') ?? false
  const shown = target ?? unsaved
  if (!shown) return null
  return (
    // Keyed by row and version, so reopening (or a newer copy) starts from fresh values
    <EditSheet
      key={`${shown.row.id}:${shown.row.updated_at ?? ''}`}
      target={shown}
      left={!target && !named}
      onDirty={setUnsaved}
      onReturn={() => pushUrl(liveUrlWith({ edit: `${shown.kind}:${shown.row.id}` }))}
      onClose={() => {
        setUnsaved(null)
        if (target) onClose()
      }}
      onChanged={onChanged}
    />
  )
}

interface EditSheetProps {
  target: EditTarget
  /** Left with the back button while something was not saved */
  left: boolean
  onDirty: (target: EditTarget | null) => void
  onReturn: () => void
  onClose: () => void
  onChanged: () => void
}

function EditSheet({ target, left, onDirty, onReturn, onClose, onChanged }: EditSheetProps) {
  /** Closing: what was typed is on its way, or thrown away on purpose */
  const done = useRef(false)
  const close = () => {
    done.current = true
    onClose()
  }
  const form = useEditForm(target, { onDone: close, onChanged })
  const [asked, setAsked] = useState(false)
  const { dirty } = form
  useEffect(() => {
    if (!done.current) onDirty(dirty ? target : null)
  }, [dirty, target, onDirty])

  return (
    <>
      <Dialog
        open
        onClose={() => (dirty ? setAsked(true) : close())}
        // The plate is as tall as the close button beside it
        title={target.kind === 'income' ? <span className="-mt-2.5 block"><EditTitle target={target} /></span> : <EditTitle target={target} />}
        footer={<EditActions form={form} />}
      >
        <div className="pt-2">
          <EditFields form={form} />
        </div>
      </Dialog>
      <EditQuestions form={form} />
      <DiscardQuestion
        open={asked || left}
        onKeep={() => {
          setAsked(false)
          if (left) onReturn()
        }}
        onDiscard={close}
      />
    </>
  )
}
