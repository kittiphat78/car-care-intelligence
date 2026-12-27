import { describe, expect, it } from 'vitest'
import { namesByUse, similarNames } from '../names'
import { recordPlate } from '../editor'

describe('namesByUse (QA DEF-02)', () => {
  it('lists names most used first, without the general customer or empty names', () => {
    expect(
      namesByUse([
        { name: 'วาโย', jobs: 89 },
        { name: '', jobs: 700 },
        { name: 'ลูกค้าทั่วไป', jobs: 3 },
        { name: 'วาโยคาร์เซ็นเตอร์ ', jobs: 115 },
        { name: 'วาโยคาร์เซ็นเตอร์', jobs: 1 },
        { name: 'ป๋าวงค์', jobs: 44 },
      ]),
    ).toEqual(['วาโยคาร์เซ็นเตอร์', 'วาโย', 'ป๋าวงค์'])
  })
})

describe('similarNames (QA DEF-02)', () => {
  const known = ['วาโยคาร์เซ็นเตอร์', 'วาโย', 'ป๋าวงค์', 'ณัฐวุฒิ']

  it('points a short or partial name to the name in use that holds it', () => {
    expect(similarNames('วาโย', known)).toEqual(['วาโยคาร์เซ็นเตอร์'])
    expect(similarNames('วาโยคาร์', known)).toEqual(['วาโยคาร์เซ็นเตอร์', 'วาโย'])
    expect(similarNames(' ณัฐ ', known)).toEqual(['ณัฐวุฒิ'])
  })

  it('never points the main spelling back to a rarer one', () => {
    expect(similarNames('วาโยคาร์เซ็นเตอร์', known)).toEqual([])
    expect(similarNames('วาโย คาร์เซ็นเตอร์', known)).toEqual([])
  })

  it('says nothing for short or unrelated names', () => {
    expect(similarNames('วา', known)).toEqual([])
    expect(similarNames('เต็นท์ A', known)).toEqual([])
    expect(similarNames('', known)).toEqual([])
  })
})

describe('recordPlate (QA DEF-04)', () => {
  it('stores one form of a plate: upper case, no spaces or dashes', () => {
    expect(recordPlate(' กล 6166 ')).toBe('กล6166')
    expect(recordPlate('กล-6166')).toBe('กล6166')
    expect(recordPlate('1กข 1234 ชร.')).toBe('1กข1234ชร.')
    expect(recordPlate('abc 12')).toBe('ABC12')
  })
})
