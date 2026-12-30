import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Queue, Yard, type ParkedCar } from '../Yard'

// The pictures of the shop: cars parked in the yard, and the roller doors of the front

const cars = (n: number): ParkedCar[] => Array.from({ length: n }, (_, i) => ({ id: `r${i + 1}`, plate: `กข${i + 1}`, type: 'รถเก๋ง', due: i === 0 }))

describe('Yard and Queue', () => {
  it('shows every car up to fifteen, then the latest fourteen and how many more came', () => {
    const { container, rerender } = render(<Yard cars={cars(15)} />)
    expect(container).toHaveTextContent('กข 1')
    expect(container).not.toHaveTextContent('+')

    rerender(<Yard cars={cars(24)} />)
    expect(container).toHaveTextContent('+10 คัน')
    expect(container).toHaveTextContent('กข 24')
    expect(screen.queryByText('กข 10')).toBeNull()
    expect(screen.getByText('กข 11')).toBeInTheDocument()
  })

  it.each([
    ['Yard', Yard],
    ['Queue', Queue],
  ])('%s: a tap opens the row of that car and leaves the keyboard where it was', (_, Picture) => {
    const onOpen = vi.fn()
    render(
      <>
        <button>ก่อนหน้า</button>
        <Picture cars={cars(3)} onOpen={onOpen} />
      </>,
    )
    const before = screen.getByRole('button', { name: 'ก่อนหน้า' })
    before.focus()

    const car = screen.getByText('กข 2')
    expect(fireEvent.mouseDown(car)).toBe(false)
    fireEvent.click(car)
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('r2')
    expect(before).toHaveFocus()
    // The list beside the picture says the same in words: nothing here for a screen reader or Tab
    expect(screen.getAllByRole('button')).toEqual([before])
    for (const b of screen.getAllByRole('button', { hidden: true }).slice(1)) expect(b).toHaveAttribute('tabindex', '-1')
  })
})

describe('ShopFront', () => {
  const doors = (root: HTMLElement) => root.querySelector('g[clip-path] > g')
  // jsdom has no AnimationEvent, so React listens there for the old name of the event
  const finish = (el: Element) => ['animationend', 'webkitAnimationEnd'].forEach((name) => fireEvent(el, new Event(name, { bubbles: true })))

  beforeEach(() => vi.resetModules())

  it('opens its doors once, when the figures arrive after a loading page', async () => {
    const { ShopFront } = await import('../ShopFront')
    const loading = render(<ShopFront doors="shut" />)
    expect(doors(loading.container)).not.toBeNull()
    expect(doors(loading.container)).not.toHaveClass('animate-roll-up')
    loading.unmount()

    const ready = render(<ShopFront />)
    expect(doors(ready.container)).toHaveClass('animate-roll-up')
    // Gone once up, so that they do not roll again when the window changes size
    finish(doors(ready.container)!)
    expect(doors(ready.container)).toBeNull()
    ready.unmount()

    // Back on the page a minute later: open already
    expect(doors(render(<ShopFront />).container)).toBeNull()
  })

  it('opens them again after signing out and in', async () => {
    const { ShopFront } = await import('../ShopFront')
    const { rememberDoors } = await import('../doors')
    render(<ShopFront />).unmount()
    expect(doors(render(<ShopFront />).container)).toBeNull()
    rememberDoors(true) // what the sign-in form does
    expect(doors(render(<ShopFront />).container)).toHaveClass('animate-roll-up')
  })

  it('takes the doors away when they were up before the page came to life', async () => {
    const { ShopFront } = await import('../ShopFront')
    const original = Object.getOwnPropertyDescriptor(Element.prototype, 'getAnimations')
    Object.defineProperty(Element.prototype, 'getAnimations', { configurable: true, value: () => [] })
    try {
      expect(doors(render(<ShopFront />).container)).toBeNull()
    } finally {
      if (original) Object.defineProperty(Element.prototype, 'getAnimations', original)
      else delete (Element.prototype as { getAnimations?: unknown }).getAnimations
    }
  })
})
