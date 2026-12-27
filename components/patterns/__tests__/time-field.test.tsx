import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { SearchField, TimeField } from '../fields'

function Time({ hint }: { hint?: string }) {
  const [time, setTime] = useState('15:15')
  return <TimeField id="t" label="เวลา" value={time} onChange={setTime} hint={hint} />
}

describe('TimeField', () => {
  it('says the time on the 24-hour clock in Thai, whatever the box shows (QA DEF-07)', () => {
    render(<Time />)
    const box = screen.getByLabelText('เวลา')
    expect(box).toHaveAccessibleDescription('15:15 น.')
    fireEvent.change(box, { target: { value: '08:05' } })
    expect(box).toHaveAccessibleDescription('08:05 น.')
  })

  it('keeps a hint it is given', () => {
    render(<Time hint="เวลาที่รถเข้า" />)
    expect(screen.getByLabelText('เวลา')).toHaveAccessibleDescription('เวลาที่รถเข้า')
  })
})

describe('SearchField', () => {
  it('hides the browser clear button, as it has its own (QA DEF-09)', () => {
    render(<SearchField id="s" label="ค้นหา" value="กข" onChange={() => {}} />)
    expect(screen.getByRole('searchbox').className).toContain('[&::-webkit-search-cancel-button]:appearance-none')
    expect(screen.getAllByRole('button', { name: 'ล้างคำค้นหา' })).toHaveLength(1)
  })
})
