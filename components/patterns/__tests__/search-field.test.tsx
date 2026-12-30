import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SearchField } from '../fields'

describe('SearchField', () => {
  it('hides the browser clear button, as it has its own (QA DEF-09)', () => {
    render(<SearchField id="s" label="ค้นหา" value="กข" onChange={() => {}} />)
    expect(screen.getByRole('searchbox').className).toContain('[&::-webkit-search-cancel-button]:appearance-none')
    expect(screen.getAllByRole('button', { name: 'ล้างคำค้นหา' })).toHaveLength(1)
  })
})
