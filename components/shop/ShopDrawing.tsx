import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { RoofStripes } from './Awning'

// The shop across the road, three bays wide, as a plain drawing that needs no script: sign-in
// and the 404 stay light. ShopFront puts the doors in that roll up.

const BAYS = [40, 196, 352]
const bays = (y: number, height: number) => BAYS.map((x) => `M${x} ${y}h128v${height}H${x}z`).join('')
const bottle = (x: number, y: number) => `M${x} ${y}h7v-9l-2-2v-4h-3v4l-2 2z`
const SLATS = BAYS.map((x) => Array.from({ length: 10 }, (_, i) => `M${x} ${126 + i * 9}h128`).join('')).join('')

/** The openings of the three bays, which the roller doors go up behind */
export const OPENINGS = bays(118, 96)

/** The three roller doors, down */
export function DoorPanels() {
  return (
    <>
      <path className="fill-front-light-2" d={OPENINGS} />
      <path className="stroke-pave" fill="none" strokeWidth="1.5" d={SLATS} />
      <path className="fill-pave" d={BAYS.map((x) => `M${x + 52} 200h24v5h-24z`).join('')} />
    </>
  )
}

/** The shop, with what is given (its doors) in front of the bays */
export function ShopDrawing({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 520 214" aria-hidden="true" focusable="false" className={cn('block', className)}>
      {/* Water tank on the roof */}
      <path className="fill-tank" d="M424 20h52v26h-52zM428 46h4v16h-4zM468 46h4v16h-4z" />
      <ellipse className="fill-tank" cx="450" cy="20" rx="26" ry="6" />
      <path className="fill-tank-2" d="M424 28h52v2h-52zM424 37h52v2h-52z" />

      <path className="fill-shop-wall" d="M20 60h480v154H20z" />
      <path className="fill-shop-roof" d="M12 52h496v12H12zM154 10h212v52H154z" />
      <rect className="fill-front-light" x="158" y="6" width="204" height="50" rx="6" />
      <text className="fill-sign-green text-[28px] font-semibold" x="260" y="40" textAnchor="middle">
        ล้างขัด
      </text>
      <path className="fill-shop-roof" d="M20 108h480v16H20z" />

      {/* Inside the three bays */}
      <path className="fill-shop-in" d={OPENINGS} />
      <path className="fill-shop-in-2" d={bays(118, 12)} />
      <path className="fill-front-dark" d={`M52 158h52v3H52zM52 184h52v3H52z${bottle(68, 158)}${bottle(56, 184)}M430 156h40v3h-40zM448 159h4v55h-4z`} />
      <path className="fill-front-light" d={bottle(56, 158) + bottle(80, 158) + bottle(70, 184)} />
      <path className="fill-count" d={bottle(92, 158)} />
      <g className="stroke-front-dark" fill="none" strokeWidth="4">
        <circle cx="140" cy="166" r="14" />
        <circle cx="140" cy="166" r="7" />
        <path d="M153 170v32q0 8 -8 8" />
      </g>
      <path className="fill-front-light-2" d="M196 130h128v36H196z" />
      <path className="stroke-pave" fill="none" strokeWidth="1.5" d="M196 138h128M196 147h128M196 156h128M196 165h128" />
      <path className="fill-front-light" d="M214 188h22l-3 26h-16z" />
      <path className="stroke-front-light" fill="none" strokeWidth="2" d="M215 188a10 9 0 0 1 20 0" />
      <path className="fill-count" d="M290 184l10 30h-20z" />
      <path className="fill-front-light" d="M286.7 194h6.6l2 6h-10.6z" />
      <g className="fill-tyre stroke-tyre-line" strokeWidth="1.5">
        <ellipse cx="386" cy="206" rx="22" ry="7" />
        <ellipse cx="386" cy="195" rx="22" ry="7" />
        <ellipse cx="386" cy="184" rx="22" ry="7" />
      </g>
      <ellipse className="fill-shop-in" cx="386" cy="183" rx="10" ry="3" />
      <rect className="fill-front-dark" x="432" y="140" width="16" height="16" rx="2" />
      <rect className="fill-front-light" x="452" y="144" width="14" height="12" rx="2" />

      {children}
      <RoofStripes count={15} x0={26} x1={494} X0={6} X1={514} y0={64} y1={98} drop={8} />
      <path className="fill-car-lamp" d="M178 132h8v12h-8zM334 132h8v12h-8z" />
    </svg>
  )
}
