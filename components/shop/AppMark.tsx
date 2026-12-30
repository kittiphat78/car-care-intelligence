import type { SVGProps } from 'react'
import { cn } from '@/lib/cn'

// The app icon inside the app (side menu, sign-in page). The files for the phone's home
// screen and the browser tab are made from the same drawing by scripts/make-icons.mjs.

const scallop = (i: number) => `M${(8 + i * 9.6).toFixed(1)} 13h9.6v10a4.8 4.8 0 0 1-9.6 0z`
const LIGHT = [0, 2, 4].map(scallop).join('')
const DARK = [1, 3].map(scallop).join('')
const CAR =
  'M3.5 31V24.5Q3.5 20.5 7.5 19.8L19 18.2L28.5 10.6Q31 8.6 34.5 8.6H50Q54 8.6 57 11L67 18.6L84.5 20.8Q92.5 22 92.5 28V31.5Q92.5 34 90 34L84.5 34A9.5 9.5 0 0 0 65.5 34L30.5 34A9.5 9.5 0 0 0 11.5 34H6Q3.5 34 3.5 31ZM25.5 18.4H42V11.8H35Q32.6 11.8 30.8 13.4ZM45.4 18.4H61.6L54.6 13Q53 11.8 50.6 11.8H45.4ZM68 33a7 7 0 1 0 14 0a7 7 0 1 0 -14 0zM72.4 33a2.6 2.6 0 1 1 5.2 0a2.6 2.6 0 1 1 -5.2 0zM14 33a7 7 0 1 0 14 0a7 7 0 1 0 -14 0zM18.4 33a2.6 2.6 0 1 1 5.2 0a2.6 2.6 0 1 1 -5.2 0z'

export function AppMark({ className, ...rest }: Omit<SVGProps<SVGSVGElement>, 'children'>) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={cn('size-10 shrink-0', className)} {...rest}>
      <rect width="64" height="64" rx="14" className="fill-sign-green" />
      {/* Keeps the tile's edge visible on the dark theme */}
      <rect x="0.5" y="0.5" width="63" height="63" rx="13.5" fill="none" strokeOpacity="0.3" className="stroke-cream" />
      <path d={LIGHT} className="fill-cream" />
      <path d={DARK} className="fill-awning-dark" />
      <path transform="translate(9.6 31.5) scale(.467)" fillRule="evenodd" d={CAR} className="fill-cream" />
    </svg>
  )
}
