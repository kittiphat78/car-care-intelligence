import type { ReactNode } from 'react'
import { useId } from 'react'
import { cn } from '@/lib/cn'
import { Car } from './Car'
import { CONE } from './EmptyBay'
import { DoorPanels, ShopDrawing } from './ShopDrawing'
import { ShopScene } from './ShopScene'

// What stands behind the card of a Gate page, which tells the page apart: the doors are down;
// the bay is closed off as well; or there is only a sign, with a car that took a wrong turn.

export type GateScene = 'shut' | 'broken' | 'lost'

/** A striped barrier between two cones */
function Barrier({ className }: { className?: string }) {
  const clip = useId()
  return (
    <svg viewBox="0 0 300 70" focusable="false" className={cn('block', className)}>
      <clipPath id={clip}>
        <rect x="46" y="16" width="208" height="24" rx="3" />
      </clipPath>
      <path className="fill-shop-roof" d="M66 12h7v56h-7zM227 12h7v56h-7z" />
      <g clipPath={`url(#${clip})`}>
        <path className="fill-front-light" d="M46 16h208v24H46z" />
        <path className="fill-count" d={[52, 96, 140, 184, 228].map((x) => `M${x} 16h22l-14 24h-22z`).join('')} />
      </g>
      <g fill="currentColor" className="text-count">
        <g transform="translate(-4 24)">{CONE}</g>
        <g transform="translate(256 24)">{CONE}</g>
      </g>
    </svg>
  )
}

/** The number of the error on a road sign made like a plate */
function LostSign() {
  return (
    <svg viewBox="0 0 520 214" focusable="false" className="block">
      <path className="fill-shop-roof" d="M186 110h9v104h-9zM325 110h9v104h-9z" />
      <rect className="fill-plate" x="118" y="28" width="284" height="104" rx="14" />
      <rect className="stroke-on-plate" fill="none" strokeWidth="5" x="127" y="37" width="266" height="86" rx="9" />
      <text className="fill-on-plate font-bold" fontSize="72" x="260" y="107" textAnchor="middle">
        404
      </text>
    </svg>
  )
}

const TREES = cn(
  'h-25 w-31 right-[calc(100%-var(--mid)+var(--front)/2-3.875rem)] md:right-auto md:left-6 short:h-18 short:w-22',
  'lg:left-[calc(var(--mid)+var(--front)/2+2%)] lg:h-34 lg:w-42',
)

const ON_ROAD: Record<GateScene, ReactNode> = {
  shut: null,
  broken: <Barrier className="w-65 -translate-x-1/2 -translate-y-8.5 md:w-80 md:-translate-y-11 lg:w-90 lg:-translate-y-7.5 short:w-36 short:-translate-y-5" />,
  lost: <Car type="รถเก๋ง" className="w-26 -translate-x-1/2 translate-y-1 text-car md:w-35 lg:w-47 lg:translate-y-10 short:w-18" />,
}

export function GatePicture({ scene }: { scene: GateScene }) {
  const closed = (
    <ShopDrawing>
      <DoorPanels />
    </ShopDrawing>
  )
  return <ShopScene front={scene === 'lost' ? <LostSign /> : closed} onRoad={ON_ROAD[scene]} trees={TREES} className="absolute inset-0" />
}
