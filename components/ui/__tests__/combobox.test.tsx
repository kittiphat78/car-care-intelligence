import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Combobox, matchOptions, type ComboboxProps } from '../Combobox'

const NAMES = ['เต็นท์ทดสอบ ก', 'พี่สมมติ', 'คุณทดลอง', 'Demo Motor']

describe('matchOptions', () => {
  it('ignores spaces and capitals, and puts what starts with the text first', () => {
    expect(matchOptions(NAMES, 'demomo')).toEqual(['Demo Motor'])
    expect(matchOptions(['ร้านทด', ...NAMES, 'ทดเอง'], 'ทด')).toEqual(['ทดเอง', 'ร้านทด', 'เต็นท์ทดสอบ ก', 'คุณทดลอง'])
  })

  it('offers everything for an empty box, up to a length worth scrolling', () => {
    expect(matchOptions(NAMES, '  ')).toEqual(NAMES)
    expect(matchOptions(Array.from({ length: 300 }, (_, i) => `ชื่อ ${i}`), 'ชื่อ')).toHaveLength(50)
  })
})

function Field(props: Partial<ComboboxProps>) {
  const [value, setValue] = useState(props.value ?? '')
  return (
    <>
      <label htmlFor="who" id="who-label">
        ลูกค้า
      </label>
      <Combobox {...props} id="who" options={props.options ?? NAMES} value={value} onChange={setValue} />
    </>
  )
}
const box = () => screen.getByRole('combobox', { name: 'ลูกค้า' })
const options = () => screen.queryAllByRole('option').map((o) => o.textContent)

describe('Combobox', () => {
  it('opens on a click, not when the focus only passes by', () => {
    render(<Field />)
    fireEvent.focus(box())
    expect(options()).toEqual([])
    expect(box()).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(box())
    expect(box()).toHaveAttribute('aria-expanded', 'true')
    expect(options()).toEqual(NAMES)
    fireEvent.click(screen.getByRole('option', { name: 'พี่สมมติ' }))
    expect(box()).toHaveValue('พี่สมมติ')
    expect(options()).toEqual([])
    // Opened again it offers all of them, with the one in the box marked
    fireEvent.click(box())
    expect(options()).toEqual(NAMES)
    expect(screen.getByRole('option', { name: 'พี่สมมติ' })).toHaveAttribute('aria-selected', 'true')
  })

  it('works with the keyboard: ↓ opens and moves, Enter takes, Escape closes', () => {
    render(<Field />)
    fireEvent.keyDown(box(), { key: 'ArrowDown' })
    fireEvent.keyDown(box(), { key: 'ArrowDown' })
    expect(document.getElementById(box().getAttribute('aria-activedescendant')!)).toHaveTextContent('พี่สมมติ')
    fireEvent.keyDown(box(), { key: 'Enter' })
    expect(box()).toHaveValue('พี่สมมติ')
    fireEvent.keyDown(box(), { key: 'ArrowUp' })
    expect(options()).toEqual(NAMES)
    fireEvent.keyDown(box(), { key: 'Escape' })
    expect(options()).toEqual([])
    expect(box()).toHaveValue('พี่สมมติ')
  })

  it('keeps a new name as typed: Enter never swaps it for one of the list', () => {
    render(<Field />)
    fireEvent.change(box(), { target: { value: 'พี่' } })
    expect(options()).toEqual(['พี่สมมติ'])
    fireEvent.keyDown(box(), { key: 'Enter' })
    expect(box()).toHaveValue('พี่')
  })

  it('with a closed list, Enter takes the best match and a text without one says so', () => {
    render(<Field listOnly emptyText="ไม่มีในรายการ" />)
    fireEvent.change(box(), { target: { value: 'demo' } })
    fireEvent.keyDown(box(), { key: 'Enter' })
    expect(box()).toHaveValue('Demo Motor')
    fireEvent.change(box(), { target: { value: 'อื่น' } })
    expect(screen.getByRole('status')).toHaveTextContent('ไม่มีในรายการ')
    expect(box()).toHaveAttribute('aria-expanded', 'false')
  })

  it('tells the form when it is left, with the list closed', () => {
    const onLeave = vi.fn()
    render(<Field onLeave={onLeave} />)
    fireEvent.click(box())
    fireEvent.blur(box())
    expect(onLeave).toHaveBeenCalledOnce()
    expect(options()).toEqual([])
  })
})
