import type { SVGProps } from 'react'
import { cn } from '@/lib/cn'

// Side views of the six car types, one colour each, all in the same 96 × 44 box on the same
// ground line, facing right. Records store the Thai name of the type, so that is the key.

const wheel = (x: number, r = 7) => `M${x - r} 33a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0zM${x - 2.6} 33a2.6 2.6 0 1 1 5.2 0a2.6 2.6 0 1 1 -5.2 0z`
// Underside with the two wheel arches, drawn from front to back
const under = (front: number, back: number) => `L${front + 9.5} 34A9.5 9.5 0 0 0 ${front - 9.5} 34L${back + 9.5} 34A9.5 9.5 0 0 0 ${back - 9.5} 34`

interface Shape {
  /** Body, windows cut out, and wheels */
  body: string
  /** Seen through the windows, under the body */
  glass?: string
  /** Two-wheelers: wheels as rings [centre x, radius, thickness] */
  rings?: ReadonlyArray<readonly [number, number, number]>
}

const SHAPES = {
  sedan: {
    body: `M3.5 31V24.5Q3.5 20.5 7.5 19.8L19 18.2L28.5 10.6Q31 8.6 34.5 8.6H50Q54 8.6 57 11L67 18.6L84.5 20.8Q92.5 22 92.5 28V31.5Q92.5 34 90 34${under(75, 21)}H6Q3.5 34 3.5 31ZM25.5 18.4H42V11.8H35Q32.6 11.8 30.8 13.4ZM45.4 18.4H61.6L54.6 13Q53 11.8 50.6 11.8H45.4Z${wheel(75)}${wheel(21)}`,
    glass: '26 18.4 33 11.8 54 11.8 61.6 18.4',
  },
  suv: {
    body: `M3.5 31V19L7.6 8.4Q8.8 5.4 12 5.4H53Q56.6 5.4 59 8L68 17.6L86 20Q92.5 21 92.5 27V31.5Q92.5 34 90 34${under(75, 21)}H6Q3.5 34 3.5 31ZM8.2 17H22V8.8H13Q11.2 8.8 10.6 10.4ZM25.4 17H41V8.8H25.4ZM44.4 17H62.6L56.4 10.2Q55 8.8 52.8 8.8H44.4Z${wheel(75)}${wheel(21)}`,
    glass: '8.2 17 11 8.8 55 8.8 62.6 17',
  },
  pickup: {
    body: `M3.5 31V20.5Q3.5 18.6 5.4 18.6H36V9.6Q36 6.4 39.2 6.4H54Q57.6 6.4 60 9L68.4 18L86 20.2Q92.5 21.2 92.5 27V31.5Q92.5 34 90 34${under(75, 20)}H6Q3.5 34 3.5 31ZM39.6 17.6H48.6V9.8H39.6ZM52 17.6H63.4L57.4 11.2Q56 9.8 53.8 9.8H52Z${wheel(75)}${wheel(20)}`,
    glass: '39.6 17.6 39.6 9.8 56 9.8 63.4 17.6',
  },
  van: {
    body: `M3.5 31V7.6Q3.5 3 8 3H63Q67.4 3 70 6.4L79 18L88 20.4Q92.5 21.8 92.5 26.5V31.5Q92.5 34 90 34${under(77, 21)}H6Q3.5 34 3.5 31ZM7.4 16H23V6.6H9Q7.4 6.6 7.4 8.2ZM26.4 16H43V6.6H26.4ZM46.4 16H57.6V6.6H46.4ZM61 16H73.4L67.2 8Q66 6.6 64 6.6H61Z${wheel(77)}${wheel(21)}`,
    glass: '7.4 16 7.4 6.6 66 6.6 73.4 16',
  },
  motorcycle: {
    body: 'M14.5 18.6Q14.5 16.4 17 16.4H42Q45.4 16.4 47 19.4L49.6 24H54.4L60.6 9.4L55.4 8.2L56.2 4.8L66.4 7.2L64.8 12.2L74.2 30.2L71 31.8L63 16.6L58.4 27.4Q57 30.6 53.4 30.6H33L25.6 32.4L24.6 29.2L32.6 25.6L28.4 21.4H17Q14.5 21.4 14.5 18.6Z',
    rings: [[24, 9, 3.4], [72, 9, 3.4]],
  },
  bigbike: {
    body: 'M5.6 12.6L22 15.2Q28 16.2 33.4 16.2L41 10.4Q43.4 8.8 46.4 9.2L56 10.6L58.4 6.4L66.6 8.6L73.8 16.6L70 18.6L77.4 29L73.6 31.4L66.4 21.6L62.2 30.4Q60 34.6 55.4 34.6H40.6Q37 34.6 35.4 31.6L34 29L22.2 32.2L21 28.4L31.8 23L26.6 19.4L15 17.8Z',
    rings: [[21, 10, 4.6], [75, 10, 4.6]],
  },
} as const satisfies Record<string, Shape>

export type CarShape = keyof typeof SHAPES

const BY_NAME: Record<string, CarShape> = {
  'รถเก๋ง': 'sedan',
  'SUV / MPV': 'suv',
  'รถกระบะ': 'pickup',
  'รถตู้ / VIP': 'van',
  'มอเตอร์ไซค์': 'motorcycle',
  'บิ๊กไบค์': 'bigbike',
}

/** The drawing for a stored car type. Old records may have none: they get the sedan */
export function carShape(name: string | null | undefined): CarShape {
  return (name && BY_NAME[name]) || 'sedan'
}

export interface CarProps extends Omit<SVGProps<SVGSVGElement>, 'children' | 'type'> {
  /** Name of the type as records store it ("รถเก๋ง") */
  type: string | null | undefined
}

/** The car in the current text colour (text-car, text-car-due), standing on its own shade */
export function Car({ type, className, ...rest }: CarProps) {
  const shape: Shape = SHAPES[carShape(type)]
  return (
    <svg viewBox="0 0 96 44" fill="currentColor" aria-hidden="true" focusable="false" className={cn('block', className)} {...rest}>
      <ellipse cx="48" cy="40.5" rx="46" ry="3" className="fill-car-shade" />
      {shape.glass && <polygon points={shape.glass} className="fill-car-glass" />}
      {shape.rings?.map(([x, r, w]) => (
        <circle key={x} cx={x} cy={40 - r} r={r - w / 2} fill="none" stroke="currentColor" strokeWidth={w} />
      ))}
      <path fillRule="evenodd" d={shape.body} />
      {shape.glass && <rect x="87" y="23.5" width="3.6" height="3.2" rx="1" className="fill-car-lamp" />}
    </svg>
  )
}
