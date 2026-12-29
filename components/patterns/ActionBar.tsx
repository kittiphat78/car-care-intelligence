import type { ReactNode } from 'react'

// The save buttons of a form, always in reach: pinned to the bottom edge of the screen while
// the form is longer than it. `data-action-bar` hides the bottom menu and lifts messages above
// the bar (globals.css). What is wrong with the form, or good to know before saving, stands
// above the buttons on phones and left of them from 700px, and on a phone held sideways.

export function ActionBar({ children, note, hint }: { children: ReactNode; note?: ReactNode; /** In place of the note, for a computer with a mouse and a keyboard */ hint?: ReactNode }) {
  return (
    <div
      data-action-bar=""
      className="sticky bottom-0 z-10 mt-auto border-t border-border bg-bg px-(--page-gutter) pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:rounded-b-xl md:bg-surface md:px-5 lg:pb-3"
    >
      {/* With large text the main button takes a line of its own instead of running off the edge */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {note ? <div className="min-w-0 basis-full short:flex-1 short:basis-60 md:flex-1 md:basis-60">{note}</div> : hint && <div className="hidden min-w-0 flex-1 mouse:block">{hint}</div>}
        {children}
      </div>
    </div>
  )
}
