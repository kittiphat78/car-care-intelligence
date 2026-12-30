'use client'

import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { cn } from '@/lib/cn'
import { IconButton } from './Button'

// interaction-specifications.md §3
// Built on the native <dialog> (ADR-14): showModal() makes the rest of the page inert,
// which traps focus and hides it from assistive tech without a library.

export type DialogVariant = 'sheet' | 'modal' | 'alert'

export interface DialogProps {
  open: boolean
  /** Called for Esc, the close button and (except alert) a tap outside */
  onClose: () => void
  title: ReactNode
  children: ReactNode
  /** Buttons pinned to the bottom of the dialog */
  footer?: ReactNode
  /**
   * sheet: comes up from below on phones, a panel at the right edge from 700px (default)
   * modal: a box in the middle on every size, closed by a button in its footer
   * alert: the same box, role="alertdialog", no tap-outside close (confirmations)
   */
  variant?: DialogVariant
  /** Width of the panel at the right edge: md = 420px, lg = 480px (long forms) */
  size?: 'md' | 'lg'
  /** Element focused when the dialog opens, e.g. the safe "ยกเลิก" button */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Accessible name of the close button */
  closeLabel?: string
  /** Short text read with the title (alert dialogs) */
  description?: ReactNode
  className?: string
}

// On a short screen (phone on its side, large text) a form dialog may use the full height,
// and its header and footer are tighter: at 85% it left ~180px for the fields (Phase A H3)
const BOX = 'top-1/2 left-1/2 max-h-[90dvh] w-[calc(100%-2.5rem)] max-w-100 -translate-x-1/2 -translate-y-1/2 rounded-lg animate-dialog-in'
const PANEL: Record<DialogVariant, string> = {
  sheet: 'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-lg animate-sheet-in short:max-h-dvh md:left-auto md:top-0 md:max-h-none md:rounded-none md:animate-side-in',
  modal: `${BOX} short:max-h-dvh`,
  alert: BOX,
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  variant = 'sheet',
  size = 'md',
  initialFocusRef,
  closeLabel = 'ปิด',
  description,
  className,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const returnFocusTo = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      returnFocusTo.current = document.activeElement as HTMLElement | null
      // The page behind stops scrolling (globals.css) and keeps the width its scrollbar took,
      // so nothing on it moves sideways. A second dialog on top of the first: already done
      if (!document.querySelector('dialog[open]')) {
        const { style, clientWidth } = document.documentElement
        style.setProperty('--scrollbar', `${window.innerWidth - clientWidth}px`)
      }
      dialog.showModal()
      initialFocusRef?.current?.focus({ preventScroll: true })
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open, initialFocusRef])

  // Give focus back to whatever opened the dialog, also when it unmounts while open
  useEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    return () => {
      if (dialog.open) dialog.close()
      returnFocusTo.current?.focus?.()
      returnFocusTo.current = null
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      role={variant === 'alert' ? 'alertdialog' : undefined}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      // Esc: let the parent decide (it owns `open`), instead of the browser closing it
      onCancel={(e) => {
        e.preventDefault()
        onCloseRef.current()
      }}
      // h-dvh: the height of the screen as it is now (URL bar, keyboard).
      // overflow-clip, not hidden: while the sheet slides in from below, the browser
      // focuses a button in it and would scroll a "hidden" box to show it, leaving the
      // sheet stuck too high with its header off screen (seen on Android)
      className="fixed inset-0 m-0 h-dvh w-full max-h-none max-w-none overflow-clip bg-transparent p-0 text-text backdrop:bg-transparent"
    >
      {open && (
        <>
          <div
            aria-hidden="true"
            data-testid="dialog-overlay"
            className="absolute inset-0 bg-overlay animate-fade-in"
            onClick={variant === 'alert' ? undefined : () => onCloseRef.current()}
          />
          <div
            className={cn(
              'absolute flex flex-col bg-surface shadow-elevation-3',
              variant === 'sheet' && (size === 'md' ? 'md:w-105' : 'md:w-120'),
              'motion-reduce:animate-fade-in',
              PANEL[variant],
              className,
            )}
          >
            {variant === 'sheet' && (
              <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-border-strong md:hidden" />
            )}
            <header className={cn('flex shrink-0 items-start gap-2 px-5 pb-2 short:pt-2 short:pb-0', variant === 'sheet' ? 'pt-2 md:pt-5' : 'pt-4')}>
              <h2 id={titleId} className="min-w-0 flex-1 pt-2.5 text-heading text-text">
                {title}
              </h2>
              {variant === 'sheet' && <IconButton icon="x" aria-label={closeLabel} onClick={() => onCloseRef.current()} className="-mr-2" />}
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
              {description && (
                <p id={descriptionId} className="mb-3 text-body text-text-secondary">
                  {description}
                </p>
              )}
              {children}
            </div>
            {footer && (
              <footer
                className={cn(
                  'flex shrink-0 gap-2 px-5 short:pt-2 short:pb-[max(0.5rem,env(safe-area-inset-bottom))]',
                  // The question's two buttons belong to its text; a form's buttons stay below a line
                  // while the fields scroll. The answer (last) is the wider one. Two answers too long
                  // for one line stand under each other
                  variant === 'sheet' ? 'border-t border-border pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] *:basis-0' : 'flex-wrap pt-1 pb-5 *:max-w-full *:basis-auto',
                  '*:grow *:last:grow-[1.4]',
                )}
              >
                {footer}
              </footer>
            )}
          </div>
        </>
      )}
    </dialog>
  )
}
