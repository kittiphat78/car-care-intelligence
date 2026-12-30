import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { revealAtOnceScript } from '@/lib/reveal-at-once'

const REACT = createRequire(import.meta.url).resolve('next/dist/compiled/react-dom/cjs/react-dom-server.node.production.js')

/** The lines React puts in the page to show a part that came late: $RC(place, part) */
function reactLines(): string {
  const found = /'(\$RB=\[\];\$RV=function.+?\$RC=function.+?)'\r?\n/.exec(readFileSync(REACT, 'utf8'))
  if (!found) throw new Error('React shows late parts in another way now: see lib/reveal-at-once.ts')
  return found[1]!.replaceAll('\\n', '\n')
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  document.body.innerHTML = ''
  for (const name of ['$RT', '$RB', '$RV', '$RC']) Reflect.deleteProperty(window, name)
})

/** A page whose data came after the first paint, or before it where there are no frames. How long until it shows? */
function open(head: string, frames = true) {
  vi.useFakeTimers()
  if (!frames) vi.stubGlobal('requestAnimationFrame', () => 0)
  // One page after another in this file: the next one has to define $RT again
  const script = head.replace("'$RT', {", "'$RT', { configurable: true,")
  const page = new Function(`${script}; ${reactLines().replaceAll('$RB=[]', 'window.$RB=[]').replaceAll('$RV=function', 'window.$RV=function').replaceAll('$RC=function', 'window.$RC=function')}; window.$RT = performance.now()`)
  page()
  document.body.innerHTML = '<main><!--$?--><template id="B:0"></template>frame<!--/$--></main><div hidden id="S:0">data</div>'
  ;(window as unknown as { $RC: (a: string, b: string) => void }).$RC('B:0', 'S:0')
  const from = performance.now()
  while (!document.querySelector('main')!.textContent.includes('data')) {
    if (performance.now() - from > 1000) throw new Error('never shown')
    vi.advanceTimersByTime(1)
  }
  return performance.now() - from
}

describe('the data of a page shows as soon as it is here', () => {
  it('in the next frame, where React alone waits 300 ms', () => {
    expect(open('')).toBeGreaterThan(250)
  })

  it('with the script in the head', () => {
    expect(open(revealAtOnceScript)).toBeLessThanOrEqual(17)
  })

  // Safari, while the scripts of a page with little text are on the way
  it('also where the browser makes no frame yet', () => {
    expect(open(revealAtOnceScript, false)).toBeLessThanOrEqual(5)
  })

  it('once: the frame that comes later finds nothing left to do', () => {
    open(revealAtOnceScript)
    vi.advanceTimersByTime(500)
    expect(document.querySelector('main')!.textContent).toBe('data')
  })
})
