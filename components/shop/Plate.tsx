import { cn } from '@/lib/cn'
import { showPlate } from './plate-text'

// The mark of this app: a registration number always looks like the plate on the car. White
// with a thin dark frame inside the edge; on the dark theme the plate is dark and the frame
// and the letters are light. One line on normal plates; where there is no room, and for a long
// one typed by hand, it wraps rather than being cut: the plate is how a car is told apart.

const SIZES = {
  sm: 'min-h-7.5 px-2 text-body',
  md: 'min-h-9 px-1.5 text-body-lg md:min-h-8 md:px-2 md:text-body',
  lg: 'min-h-13 min-w-39 px-3 text-title-lg',
} as const

export function Plate({ plate, size = 'md', className }: { plate: string; size?: keyof typeof SIZES; className?: string }) {
  return <span className={cn('plate-frame inline-grid max-w-full place-items-center rounded-sm bg-plate py-1 text-center leading-tight font-bold wrap-anywhere text-on-plate', SIZES[size], className)}>{showPlate(plate)}</span>
}
