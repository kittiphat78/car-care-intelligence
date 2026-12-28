import type { SVGProps } from 'react'
import { cn } from '@/lib/cn'

// One set of line icons on a 24px grid, drawn for this app (no library, ADR-14). The line is
// 1.6px at every size. Icons are decorative: the meaning comes from the text next to them,
// so they are always aria-hidden.
const PATHS = {
  // Pages
  dashboard: <path d="M4 20V10.5L12 4l8 6.5V20h-5.5v-6h-5v6z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3.2 2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  history: (
    <>
      <path d="M5 4.5h12a2 2 0 0 1 2 2v13H7a2 2 0 0 1-2-2z" />
      <path d="M8.5 9h7M8.5 13h7" />
    </>
  ),
  users: (
    <>
      <circle cx="9.5" cy="8.5" r="3.5" />
      <path d="M3.5 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.4a3.5 3.5 0 0 1 0 6.2M17.5 14.4c1.9.8 3 2.6 3 5.1" />
    </>
  ),
  more: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  // The two jobs
  wash: <path d="M12 3.5c3.4 4 5.5 6.9 5.5 9.7a5.5 5.5 0 0 1-11 0c0-2.8 2.1-5.7 5.5-9.7z" />,
  polish: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8 13l5-5M11 16l5-5" />
    </>
  ),
  // Doing things
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </>
  ),
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  refresh: <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9M19.5 4.5V9H15" />,
  send: <path d="M12 19.5V5M6 11l6-6 6 6" />,
  download: <path d="M12 4v10.5M7.5 10.5L12 15l4.5-4.5M4.5 19.5h15" />,
  receipt: (
    <>
      <path d="M6 3.5h12v17l-2.4-1.5-2.4 1.5-2.4-1.5-2.4 1.5L6 20.5z" />
      <path d="M9.5 8.5h5M9.5 12.5h5" />
    </>
  ),
  file: (
    <>
      <path d="M6 3.5h8L18.5 8v12.5H6z" />
      <path d="M14 3.5V8h4.5M9 12.5h6M9 16h6" />
    </>
  ),
  calendar: <path d="M4.5 6h15v14h-15zM4.5 10.5h15M8.5 3.5V7M15.5 3.5V7" />,
  phone: <path d="M6 4h3l1.5 4.5-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2L20 15v3a2 2 0 0 1-2.2 2C10.5 19.3 4.7 13.5 4 6.2A2 2 0 0 1 6 4z" />,
  copy: (
    <>
      <path d="M9 9h10.5v10.5H9z" />
      <path d="M15 9V4.5H4.5V15H9" />
    </>
  ),
  pencil: <path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5z" />,
  trash: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" />,
  logout: <path d="M13 4.5H5.5v15H13M10 12h10M16.5 8.5L20 12l-3.5 3.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  eye: (
    <>
      <path d="M3 12c2.5-4.3 5.5-6.5 9-6.5s6.5 2.2 9 6.5c-2.5 4.3-5.5 6.5-9 6.5S5.5 16.3 3 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  'eye-off': <path d="M4.5 4.5l15 15M9.5 5.9c.8-.25 1.6-.4 2.5-.4 3.5 0 6.5 2.2 9 6.5-.8 1.4-1.7 2.6-2.6 3.5M14.3 18.2c-.7.2-1.5.3-2.3.3-3.5 0-6.5-2.2-9-6.5 1-1.8 2.2-3.2 3.4-4.3" />,
  // Saying things
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  'check-circle': (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8 12.3l2.8 2.8L16 9.5" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4.5l8.5 15h-17z" />
      <path d="M12 10v4.5M12 17v.2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8v.2" />
    </>
  ),
  'no-net': <path d="M4 4l16 16M5 12.5c1-1 2.2-1.7 3.5-2.2M12.5 9.5c2.5.1 4.7 1.2 6.5 3M8.5 16c1-.9 2.2-1.4 3.5-1.4M12 19v.2" />,
  'chevron-right': <path d="M9.5 5.5L16 12l-6.5 6.5" />,
  'chevron-left': <path d="M14.5 5.5L8 12l6.5 6.5" />,
  'chevron-down': <path d="M5.5 9.5L12 16l6.5-6.5" />,
  'arrow-up': <path d="M12 19.5V5M6 11l6-6 6 6" />,
  'arrow-down': <path d="M12 4.5V19M6 13l6 6 6-6" />,
  // Weather and theme
  sun: (
    <>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
    </>
  ),
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  cloud: <path d="M7.5 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17.6 11.5 3.3 3.3 0 0 1 17 18z" />,
  rain: (
    <>
      <path d="M7.5 15a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17.6 8.5 3.3 3.3 0 0 1 17 15z" />
      <path d="M9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5" />
    </>
  ),
  // Things
  car: (
    <>
      <path d="M6 16.5H4V13l2-1 2-4.5h8l2 4.5 2 1v3.5h-2M10 16.5h4" />
      <circle cx="8" cy="16.5" r="2" />
      <circle cx="16" cy="16.5" r="2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M5 19.5c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" />
    </>
  ),
} as const

export type IconName = keyof typeof PATHS
export const ICON_NAMES = Object.keys(PATHS) as IconName[]

const SIZES = { sm: 'size-4', md: 'size-5', lg: 'size-6' } as const
// The same 1.6px line on 16, 20 and 24px
const STROKE = { sm: 2.4, md: 1.92, lg: 1.6 } as const

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  name: IconName
  size?: keyof typeof SIZES
}

export function Icon({ name, size = 'md', strokeWidth = STROKE[size], className, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0', SIZES[size], className)}
      {...rest}
    >
      {PATHS[name]}
    </svg>
  )
}

// Shown in a button after it is pressed, until the server answers. The busy state is announced
// by its container, so the spinner itself is hidden from assistive tech.
export function Spinner({ size = 'sm', className }: { size?: 'xs' | 'sm' | 'lg'; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0 animate-spin motion-reduce:[animation-duration:2.5s]', size === 'xs' ? 'size-4' : size === 'sm' ? 'size-5' : 'size-8', className)}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
