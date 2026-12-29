import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const nav = vi.hoisted(() => ({ pathname: '/history', router: { prefetch: vi.fn() } }))
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname, useRouter: () => nav.router }))

import { IDLE_PREFETCH_DELAY_MS, IdlePrefetch } from '../nav/IdlePrefetch'
import { RECORDS, forget } from '@/lib/data-store'
import { warmOtherPagesData } from '@/lib/prefetch-data'

const setConnection = (value: unknown) => Object.defineProperty(navigator, 'connection', { value, configurable: true })
const pages = () => nav.router.prefetch.mock.calls.map(([path]) => path)
/** The pause after a page opens, then the idle moment (jsdom has no requestIdleCallback) */
const rest = () => act(() => vi.advanceTimersByTime(IDLE_PREFETCH_DELAY_MS))

beforeEach(() => {
  nav.pathname = '/history'
  window.history.replaceState(null, '', '/history')
  vi.useFakeTimers()
  nav.router.prefetch.mockClear()
  vi.mocked(warmOtherPagesData).mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  setConnection(undefined)
})

describe('IdlePrefetch (ADR-29)', () => {
  it('loads the other pages of the menu ahead, whole, once the open page has had its turn', () => {
    render(<IdlePrefetch />)
    act(() => vi.advanceTimersByTime(IDLE_PREFETCH_DELAY_MS - 1))
    expect(nav.router.prefetch).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(pages()).toEqual(['/', '/debts', '/add', '/customers', '/more'])
    expect(nav.router.prefetch.mock.calls[0]?.[1]).toMatchObject({ kind: 'full' })
    // …and the data that does not come with them
    expect(warmOtherPagesData).toHaveBeenCalledWith('/history', expect.any(Map))
    expect([...vi.mocked(warmOtherPagesData).mock.calls[0]![1].keys()]).toEqual(pages())
  })

  it('makes them ready again after a save, edit or delete, and when Next.js threw them away', () => {
    render(<IdlePrefetch />)
    rest()
    act(() => forget(RECORDS))
    rest()
    expect(warmOtherPagesData).toHaveBeenCalledTimes(2)

    act(() => nav.router.prefetch.mock.calls.at(-1)![1].onInvalidate())
    // Gone: its data does not count as being there
    expect(vi.mocked(warmOtherPagesData).mock.calls[0]![1].has('/more')).toBe(false)
    rest()
    expect(warmOtherPagesData).toHaveBeenCalledTimes(3)
  })

  it('looks again when the app is opened from the background', () => {
    render(<IdlePrefetch />)
    rest()
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    rest()
    expect(warmOtherPagesData).toHaveBeenCalledTimes(2)
  })

  it('loads nothing extra with Data Saver on', () => {
    setConnection({ saveData: true })
    render(<IdlePrefetch />)
    act(() => vi.runAllTimers())
    expect(nav.router.prefetch).not.toHaveBeenCalled()
    expect(warmOtherPagesData).not.toHaveBeenCalled()
  })

  it('leaves the network to the save on /add', () => {
    nav.pathname = '/add'
    render(<IdlePrefetch />)
    act(() => vi.runAllTimers())
    act(() => forget(RECORDS))
    act(() => vi.runAllTimers())
    expect(nav.router.prefetch).not.toHaveBeenCalled()
    expect(warmOtherPagesData).not.toHaveBeenCalled()
  })

  it('waits until nobody is typing (ADR-23)', () => {
    const box = document.createElement('input')
    document.body.append(box)
    box.focus()
    box.value = '08'
    render(<IdlePrefetch />)
    rest()
    expect(nav.router.prefetch).not.toHaveBeenCalled()
    act(() => box.blur())
    rest()
    expect(nav.router.prefetch).toHaveBeenCalled()
    box.remove()
  })

  it('sends nothing while the address holds a search (ADR-23)', () => {
    nav.pathname = '/customers'
    window.history.replaceState(null, '', '/customers?q=08')
    render(<IdlePrefetch />)
    act(() => vi.runAllTimers())
    expect(nav.router.prefetch).not.toHaveBeenCalled()
  })

  it('loads nothing when the page is left before the device is idle', () => {
    const { unmount } = render(<IdlePrefetch />)
    unmount()
    act(() => vi.runAllTimers())
    expect(nav.router.prefetch).not.toHaveBeenCalled()
    expect(warmOtherPagesData).not.toHaveBeenCalled()
  })
})
