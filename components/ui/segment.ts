import { cn } from '@/lib/cn'

// A segmented control: options side by side on one track, the chosen one raised. Shared by
// Tabs and ChoiceGroup. The control is 48px high and so is each option: an option reaches over
// the track's padding with a clear border, so its colour covers only the 40px you see.
// Equal widths, except that no option gets narrower than its longest word (large text).
// Colours come from track / thumb, which the green wall changes for everything on it (on-wall).

export const SEGMENT_TRACK = 'grid auto-cols-[minmax(min-content,1fr)] grid-flow-col rounded-lg bg-track p-1'

export const segmentOption = (chosen: boolean) =>
  cn(
    'focus-ring [--focus-ring-offset:-3px] -my-1 inline-flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-lg border-y-4 border-transparent bg-clip-padding px-2 text-body transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 mouse:min-h-11',
    chosen ? 'bg-thumb font-semibold text-on-thumb' : 'text-on-track hover:bg-thumb/25',
  )
