'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

// Wraps every page inside the menus and starts anew when another page opens (not when only the
// search part of the address changes). The new page fades in from half; the first one of a visit is
// just there. Opacity only: a transform here would tie the fixed save bar of /add to the page.

let opened = false

export default function PageTemplate({ children }: { children: ReactNode }) {
  const [fade] = useState(() => opened)
  useEffect(() => {
    opened = true
  }, [])
  // A page marked data-fill gets the height of the window through this box too (AppShell)
  return <div className={cn('has-[>[data-fill]]:grid has-[>[data-fill]]:grid-cols-1', fade && 'motion-safe:animate-page-in')}>{children}</div>
}
