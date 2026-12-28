import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CountUp } from '@/components/ui'

// Frames are stepped by hand: `tick(ms)` runs one frame that many ms after the first one
let frames: FrameRequestCallback[] = []
const tick = (ms: number) =>
  act(() => {
    const due = frames
    frames = []
    for (const run of due) run(1000 + ms)
  })

/** What globals.css does in the browser: the amount is blank until the page can count it */
const blankUntilLive = () => {
  const real = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
    const style = real(el, pseudo)
    return (el as HTMLElement).dataset?.live === undefined ? new Proxy(style, { get: (s, k) => (k === 'visibility' ? 'hidden' : Reflect.get(s, k)) }) : style
  })
}

beforeEach(() => {
  frames = []
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => frames.push(run))
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = []
  })
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(120)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const amount = () => document.querySelector('[data-count]')!.textContent

describe('CountUp', () => {
  it('counts from 0 to the amount when the page opens', () => {
    blankUntilLive()
    render(<CountUp value={2190} />)
    expect(amount()).toBe('฿0')
    tick(0)
    tick(300)
    const partWay = Number(amount()!.replace(/\D/g, ''))
    expect(partWay).toBeGreaterThan(0)
    expect(partWay).toBeLessThan(2190)
    tick(900)
    expect(screen.getByText('฿2,190')).toBeInTheDocument()
    expect(frames).toHaveLength(0)
  })

  it('moves from the old amount to the new one, also into a loss', () => {
    blankUntilLive()
    const { rerender } = render(<CountUp value={300} />)
    tick(0)
    tick(900)
    rerender(<CountUp value={-470} />)
    expect(amount()).toBe('฿300')
    tick(0)
    tick(700)
    expect(amount()).toBe('−฿470')
  })

  it('leaves an amount that already stands on the screen (a slow phone)', () => {
    render(<CountUp value={2190} />)
    expect(amount()).toBe('฿2,190')
    expect(frames).toHaveLength(0)
  })

  it('shows the amount at once where it is not on this screen', () => {
    blankUntilLive()
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(0)
    render(<CountUp value={2190} />)
    expect(amount()).toBe('฿2,190')
  })
})
