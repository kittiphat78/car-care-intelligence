'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { doorsWereDown, rememberDoors } from './doors'
import { DoorPanels, OPENINGS, ShopDrawing } from './ShopDrawing'

// The shop with roller doors that tell the state of the app: down while a page loads, up once
// it is ready. They only roll when they were last seen down, so going back and forth between
// pages does not open them again.

export function ShopFront({ doors = 'open', className }: { doors?: 'open' | 'shut'; className?: string }) {
  const clip = useId()
  const shut = doors === 'shut'
  // The doors are taken away once they are up: left there, they would roll again when the
  // window changes size
  const [rolling, setRolling] = useState(() => !shut && doorsWereDown())
  const doorsRef = useRef<SVGGElement>(null)
  useEffect(() => {
    rememberDoors(shut)
  }, [shut])
  useEffect(() => {
    // On a slow start they were up before this page came to life: nobody heard them finish
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (doorsRef.current?.getAnimations?.().length === 0) setRolling(false)
  }, [])

  return (
    <ShopDrawing className={className}>
      {(shut || rolling) && (
        <>
          <clipPath id={clip}>
            <path d={OPENINGS} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            <g ref={doorsRef} onAnimationEnd={() => setRolling(false)} className={rolling ? 'animate-roll-up [transform:translateY(-96px)] motion-reduce:animate-none' : undefined}>
              <DoorPanels />
            </g>
          </g>
        </>
      )}
    </ShopDrawing>
  )
}
