'use client'

import { useSyncExternalStore } from 'react'
import { useHydrated } from './use-hydrated'

/**
 * Whether a CSS media query matches, kept up to date. For parts that should exist in
 * only one layout instead of rendering both and hiding one with CSS (optimization-log
 * O-04). Before hydration, and where matchMedia is missing (tests), it answers false,
 * so render the phone layout for false.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  )
}

/** Phones and up from there (md): the second kind has the scenery and the cards */
export const WIDE = '(min-width: 43.75rem)'

/**
 * For a part drawn in two layouts, which of them to put in the page. The HTML from the server
 * has both, since the server does not know the screen, and CSS hides one. Once React has taken
 * over, and on every page opened by a tap, only the one on this screen is made: the other was
 * up to half the work of opening a page on a phone.
 */
export function useLayouts(query: string): { wide: boolean; narrow: boolean } {
  const matches = useMediaQuery(query)
  // Tests have no matchMedia and see both, like the server
  const known = useHydrated() && typeof window.matchMedia === 'function'
  return { wide: !known || matches, narrow: !known || !matches }
}

/** A computer: a box may be ready to type in at once. On phones that would bring up the keyboard */
export const hasMouse = () => typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
