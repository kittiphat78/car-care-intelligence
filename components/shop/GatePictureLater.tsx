'use client'

import { lazy, Suspense, type ComponentType } from 'react'
import type { GateScene } from './GatePicture'

// The error page and the 404 come along with every page of the app, so they fetch their picture
// only when they are shown. Without a connection there is no picture: the words and the
// buttons do not wait for it.
const Picture = lazy<ComponentType<{ scene: GateScene }>>(() =>
  import('./GatePicture').then(
    (m) => ({ default: m.GatePicture }),
    () => ({ default: () => null }),
  ),
)

export function GatePictureLater({ scene }: { scene: GateScene }) {
  return (
    <Suspense>
      <Picture scene={scene} />
    </Suspense>
  )
}
