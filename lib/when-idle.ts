/** Once the page is ready and the device has nothing better to do. Returns how to call it off */
export function whenIdle(run: () => void): () => void {
  // Safari has no requestIdleCallback
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 1500 })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(run, 200)
  return () => clearTimeout(id)
}
