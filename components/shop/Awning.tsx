import { cn } from '@/lib/cn'

// The shop's striped awning, on every page: whole on the phone's home page, a thin one under
// the title of the other phone pages, and the front edge of the roof from 700px. Flat shapes
// that stretch to the width of the screen; the stripes of one colour are one path.

const r1 = (n: number) => Math.round(n * 10) / 10

/** Hanging strips with round ends: `count` of them, `w` wide, straight for `v`, round for `r` */
function strips(count: number, w: number, v: number, r: number, odd: 0 | 1): string {
  let d = ''
  for (let i = odd; i < count; i += 2) d += `M${i * w} 0h${w}v${v}a${w / 2} ${r} 0 0 1 -${w} 0z`
  return d
}

function Strips({ count, w, h, v, r, className }: { count: number; w: number; h: number; v: number; r: number; className: string }) {
  return (
    <svg viewBox={`0 0 ${count * w} ${h}`} preserveAspectRatio="none" aria-hidden="true" focusable="false" className={className}>
      <path d={strips(count, w, v, r, 0)} className="fill-awning-light" />
      <path d={strips(count, w, v, r, 1)} className="fill-awning-dark" />
    </svg>
  )
}

/** Over the yard on the phone's home page */
export function Awning({ className }: { className?: string }) {
  return <Strips count={13} w={30} h={36} v={24} r={11} className={cn('relative z-1 block h-9 w-full', className)} />
}

/** Under the title of every other phone page, on the grey edge of the eave */
export function ThinAwning({ className }: { className?: string }) {
  return (
    <div className={cn('border-b-4 border-eave bg-eave', className)}>
      <Strips count={25} w={16} h={20} v={12} r={7} className="block h-5 w-full" />
    </div>
  )
}

export interface RoofLine {
  /** Number of stripes (odd, so both ends are light) */
  count: number
  /** Left and right of the top edge, then of the bottom edge */
  x0: number
  x1: number
  X0: number
  X1: number
  y0: number
  y1: number
  /** How far the strips hang below the roof before they round off */
  drop: number
}

/** An awning seen from the front: a sloped roof, and hanging strips in a darker tone */
export function roofPaths({ count, x0, x1, X0, X1, y0, y1, drop }: RoofLine): { light: string; dark: string; lightEdge: string; darkEdge: string } {
  const top = (k: number) => r1(x0 + ((x1 - x0) * k) / count)
  const low = (k: number) => r1(X0 + ((X1 - X0) * k) / count)
  const w = (X1 - X0) / count
  const out = { light: '', dark: '', lightEdge: '', darkEdge: '' }
  for (let i = 0; i < count; i++) {
    const roof = `M${top(i)} ${y0}H${top(i + 1)}L${low(i + 1)} ${y1}H${low(i)}z`
    const edge = `M${low(i)} ${y1}H${low(i + 1)}v${drop}a${r1(w / 2)} ${r1(w * 0.4)} 0 0 1 ${r1(-w)} 0z`
    if (i % 2) {
      out.dark += roof
      out.darkEdge += edge
    } else {
      out.light += roof
      out.lightEdge += edge
    }
  }
  return out
}

/** The four paths of roofPaths, in the awning's colours */
export function RoofStripes(line: RoofLine) {
  const { light, dark, lightEdge, darkEdge } = roofPaths(line)
  return (
    <>
      <path d={light} className="fill-front-light" />
      <path d={lightEdge} className="fill-front-light-2" />
      <path d={dark} className="fill-front-dark" />
      <path d={darkEdge} className="fill-front-dark-2" />
    </>
  )
}

// Stripes stay about 45px wide: three drawings, one shown per screen width
const BARS = [
  { count: 19, className: 'lg:hidden' },
  { count: 23, className: 'max-lg:hidden 3xl:hidden' },
  { count: 33, className: 'max-3xl:hidden' },
] as const

/** The front edge of the roof, across the page under the title bar (from 700px) */
export function RoofBar({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('relative z-2 h-11 pc-short:h-9', className)}>
      {BARS.map(({ count, className: when }) => (
        <svg key={count} viewBox={`0 0 ${count * 46} 62`} preserveAspectRatio="none" focusable="false" className={cn('block size-full', when)}>
          <RoofStripes count={count} x0={36} x1={count * 46 - 36} X0={0} X1={count * 46} y0={0} y1={34} drop={8} />
        </svg>
      ))}
    </div>
  )
}
