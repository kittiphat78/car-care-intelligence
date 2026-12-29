'use client'

import { useEffect, useState, type ReactNode } from 'react'

// Wraps every page inside the menus and starts anew when another page opens (not when only the
// search part of the address changes). The new page fades in; the first one of a visit is just
// there. Opacity only: a transform here would tie the fixed save bar of /add to the page.

let opened = false

export default function PageTemplate({ children }: { children: ReactNode }) {
  const [fade] = useState(() => opened)
  useEffect(() => {
    opened = true
  }, [])
  return <div className={fade ? 'motion-safe:animate-page-in' : undefined}>{children}</div>
}
