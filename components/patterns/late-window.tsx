'use client'

import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useToast } from '@/components/ui/Toast'
import { toAppError } from '@/lib/errors'
import { reportAppError } from '@/lib/observability'
import { whenIdle } from '@/lib/when-idle'

/**
 * A window that is opened far less often than the pages it belongs to: its code comes after the
 * page, when the device is idle, or as soon as it is wanted. `failed` is said when it cannot be had.
 */
export function lateWindow<P extends { onClose: () => void }>(load: () => Promise<ComponentType<P>>, wanted: (props: P) => boolean, failed: string): ComponentType<P> {
  // Kept for the pages after this one
  let ready: ComponentType<P> | null = null
  const get = async () => (ready ??= await load())

  return function LateWindow(props: P) {
    const toast = useToast()
    const [Window, setWindow] = useState(() => ready)
    // Without a connection this one may fail: it is asked for again when it is wanted
    useEffect(() => whenIdle(() => void get().then((loaded) => setWindow(() => loaded), () => {})), [])

    const closeRef = useRef(props.onClose)
    useEffect(() => {
      closeRef.current = props.onClose
    })
    const waiting = wanted(props) && !Window
    useEffect(() => {
      if (!waiting) return
      let gone = false
      get().then(
        (loaded) => !gone && setWindow(() => loaded),
        (cause) => {
          if (gone) return
          reportAppError(toAppError(cause))
          toast.error(failed)
          closeRef.current()
        },
      )
      return () => {
        gone = true
      }
    }, [waiting, toast])

    // Stays once it is here: it asks before unsaved changes are lost, also after the back button
    return Window && <Window {...props} />
  }
}
