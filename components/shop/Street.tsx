import { cn } from '@/lib/cn'

// The street the shop stands on, on the wide home page: town and trees behind it, the kerb in
// front. Flat shapes only; everything here is a picture (aria-hidden).

const POLE = (x: number) => `M${x} 150V26h4v124zM${x - 16} 36h36v3h-36zM${x - 12} 50h28v3h-28z`

/** Houses, tree tops and the power line, far behind the shop */
export function FarTown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" className={cn('block', className)}>
      <path className="fill-far-1" d="M420 150V88h84V66h64v40h60v44zM760 150V92l50-28l50 28v58zM900 150V70h70v26h80V82h90v68zM1140 150V100h60v50z" />
      <path
        className="fill-far-2"
        d="M0 150v-22a30 30 0 0 1 48-20a34 34 0 0 1 62-4a28 28 0 0 1 48 12a26 26 0 0 1 44 6a24 24 0 0 1 40 8a24 24 0 0 1 40 4a30 30 0 0 1 54-8a30 30 0 0 1 54 2a26 26 0 0 1 46 2a30 30 0 0 1 56-8a30 30 0 0 1 56 4a24 24 0 0 1 42 6a30 30 0 0 1 56-10a34 34 0 0 1 62 2a28 28 0 0 1 50 4a26 26 0 0 1 46 2a30 30 0 0 1 56-4a28 28 0 0 1 52 4a26 26 0 0 1 48 0a24 24 0 0 1 40 6v14z"
      />
      <path className="fill-far-3" d={POLE(560) + POLE(1000)} />
      <path className="stroke-far-3" fill="none" strokeWidth="1.5" d="M562 37Q780 62 1002 37Q1120 58 1240 40M562 51Q780 78 1002 51Q1120 74 1240 54" />
    </svg>
  )
}

const TREE = {
  trunk: 'M-4 0h8v-46h-8z',
  back: 'M-34 -44a20 20 0 0 1 8 -34a26 26 0 0 1 50 -4a21 21 0 0 1 10 38a16 16 0 0 1 -22 6h-24a16 16 0 0 1 -22 -6z',
  front: 'M-6 -40a18 18 0 0 1 10 -34a20 20 0 0 1 22 4a20 20 0 0 1 8 26a16 16 0 0 1 -22 6h-10z',
}

/** Two trees beside the shop */
export function Trees({ className }: { className?: string }) {
  return (
    <svg viewBox="-60 -120 150 120" aria-hidden="true" focusable="false" className={cn('block', className)}>
      {['scale(1.1)', 'translate(56 0) scale(0.7)'].map((transform) => (
        <g key={transform} transform={transform}>
          <path className="fill-trunk" d={TREE.trunk} />
          <path className="fill-front-dark-2" d={TREE.back} />
          <path className="fill-front-dark" d={TREE.front} />
        </g>
      ))}
    </svg>
  )
}

/** The painted kerb: cream and green, 48px each, on any width */
export function Kerb({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" className={cn('block h-2 w-full bg-kerb', className)}>
      <line x1="0" y1="4" x2="100%" y2="4" strokeWidth="8" strokeDasharray="48 48" className="stroke-kerb-2" />
    </svg>
  )
}

/** The pavement and the painted kerb, where the road with the cars begins */
export function RoadEdge({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('shrink-0', className)}>
      <div className="h-2.5 bg-pave" />
      <Kerb />
    </div>
  )
}
