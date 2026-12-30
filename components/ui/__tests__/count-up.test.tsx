import { renderToString } from 'react-dom/server'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CountUp } from '@/components/ui'
import { countScript } from '@/components/ui/count-start'

// Frames are stepped by hand: `tick(ms)` runs one frame that many ms after the page opened
let frames: FrameRequestCallback[] = []
let now = 0
const tick = (ms: number) =>
  act(() => {
    now = 1000 + ms
    const due = frames
    frames = []
    for (const run of due) run(now)
  })

beforeEach(() => {
  frames = []
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => frames.push(run))
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = []
  })
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(120)
})
afterEach(() => {
  document.documentElement.removeAttribute('data-counting')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const el = () => document.querySelector<HTMLElement>('[data-count]')!
const amount = () => el().textContent!
const digits = () => Number(amount().replace(/\D/g, ''))

describe('CountUp', () => {
  it('counts from 0 to the amount when its page opens', () => {
    render(<CountUp value={2190} />)
    expect(amount()).toBe('฿0')
    tick(0)
    tick(300)
    expect(digits()).toBeGreaterThan(0)
    expect(digits()).toBeLessThan(2190)
    tick(900)
    expect(screen.getByText('฿2,190')).toBeInTheDocument()
    expect(frames).toHaveLength(0)
  })

  it('keeps room for the final amount without measuring the page', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
    HTMLElement.prototype.checkVisibility = () => true
    render(<CountUp value={-2190} />)
    expect(amount()).toBe('฿0')
    // Shown by the stylesheet above the digits, with no height ([data-room]::before)
    expect(el()).toHaveAttribute('data-room', '−฿2,190')
    expect(width).not.toHaveBeenCalled()
    Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility')
  })

  it('moves from the old amount to the new one, also into a loss', () => {
    const { rerender } = render(<CountUp value={300} />)
    tick(0)
    tick(900)
    rerender(<CountUp value={-470} />)
    expect(amount()).toBe('฿300')
    tick(1000)
    tick(1700)
    expect(amount()).toBe('−฿470')
  })

  it('shows the amount at once where it is not on this screen', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(0)
    render(<CountUp value={2190} />)
    expect(amount()).toBe('฿2,190')
    expect(frames).toHaveLength(0)
  })
})

describe('a page sent by the server', () => {
  const sent = (page: React.ReactElement) => {
    const container = document.createElement('div')
    container.innerHTML = renderToString(page)
    document.body.append(container)
    new Function(countScript)()
    return container
  }

  it('counts from its first frame, and CountUp goes on from there without starting again', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const container = sent(<CountUp value={-2190} />)
    tick(0)
    expect(amount()).toBe('฿0')
    tick(0)
    tick(200)
    const early = digits()
    expect(early).toBeGreaterThan(0)

    // The app wakes up in the middle of the count
    now = 1300
    render(<CountUp value={-2190} />, { container, hydrate: true })
    const taken = digits()
    expect(taken).toBeGreaterThan(early)
    expect(taken).toBeLessThan(2190)
    tick(400)
    expect(digits()).toBeGreaterThan(taken)
    tick(900)
    expect(amount()).toBe('−฿2,190')
    expect(errors).not.toHaveBeenCalled()
    container.remove()
  })

  it('is taken over also before its first step', () => {
    const container = sent(<CountUp value={2190} />)
    tick(0)
    render(<CountUp value={2190} />, { container, hydrate: true })
    expect(amount()).toBe('฿0')
    tick(100)
    tick(400)
    expect(digits()).toBeGreaterThan(0)
    expect(digits()).toBeLessThan(2190)
    tick(1000)
    expect(amount()).toBe('฿2,190')
    container.remove()
  })

  it('finishes by itself on a phone where the app is late', () => {
    const container = sent(<CountUp value={2190} openingMs={1200} />)
    tick(0)
    tick(0)
    tick(1100)
    expect(digits()).toBeLessThanOrEqual(2190)
    tick(1200)
    expect(amount()).toBe('฿2,190')

    now = 4000
    render(<CountUp value={2190} openingMs={1200} />, { container, hydrate: true })
    expect(amount()).toBe('฿2,190')
    tick(3010)
    expect(amount()).toBe('฿2,190')
    container.remove()
  })

  it('waits for an amount React puts in place some frames after the page is complete', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(0)
    const container = sent(<CountUp value={2190} />)
    expect(document.readyState).toBe('complete')
    tick(0)
    tick(300)
    // Out of sight until it starts, so the final amount never shows first
    expect(document.documentElement).toHaveAttribute('data-counting')
    expect(el()).not.toHaveAttribute('data-live')

    width.mockReturnValue(120)
    tick(320)
    expect(amount()).toBe('฿0')
    expect(el()).toHaveAttribute('data-live')
    tick(340)
    tick(640)
    expect(digits()).toBeGreaterThan(0)
    expect(digits()).toBeLessThan(2190)
    container.remove()
  })

  it('leaves an amount that is not on this screen as it is, and hides nothing for good', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(0)
    const container = sent(<CountUp value={2190} />)
    tick(0)
    tick(300)
    expect(amount()).toBe('฿2,190')
    expect(el()).not.toHaveAttribute('data-live')
    tick(1000)
    expect(document.documentElement).not.toHaveAttribute('data-counting')
    expect(frames).toHaveLength(0)
    container.remove()
  })
})
