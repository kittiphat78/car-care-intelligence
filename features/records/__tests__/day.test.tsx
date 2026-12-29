import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appError } from '@/lib/errors'
import { err, ok } from '@/lib/result'

const api = vi.hoisted(() => ({ listBetween: vi.fn(), createIncome: vi.fn(), createExpense: vi.fn() }))
vi.mock('../api', () => api)
vi.mock('@/features/history/shared', () => ({ keptPeriod: () => undefined }))
vi.mock('@/lib/observability', () => ({ reportAppError: vi.fn() }))

import { forget } from '@/lib/data-store'
import { useDayEntries } from '../day'

const car = (id: string, seq_number: number) => ({ id, seq_number, plate: id, price: 100, created_at: '2026-12-24T03:00:00Z' })
const cost = { id: 'x1', title: 'ค่าข้าว', amount: 180, created_at: '2026-12-24T04:00:00Z' }

beforeEach(() => {
  forget()
  api.listBetween.mockReset()
  api.listBetween.mockImplementation((table: string) => Promise.resolve(ok(table === 'records' ? [car('b', 2), car('a', 1)] : [cost])))
})

describe('useDayEntries', () => {
  it('asks for the chosen day only, from midnight to midnight in Bangkok', async () => {
    const { result } = renderHook(() => useDayEntries('2026-12-24', { withExpenses: true }))
    expect(result.current.records).toBeNull()
    expect(result.current.nextNumber).toBeNull()
    await waitFor(() => expect(result.current.records).toHaveLength(2))
    expect(api.listBetween.mock.calls.map(([table, start, end]) => [table, start.toISOString(), end.toISOString()])).toEqual([
      ['records', '2026-12-23T17:00:00.000Z', '2026-12-24T17:00:00.000Z'],
      ['expenses', '2026-12-23T17:00:00.000Z', '2026-12-24T17:00:00.000Z'],
    ])
    expect(result.current.nextNumber).toBe(3)
    expect(result.current.expenses).toHaveLength(1)
  })

  it('leaves the expenses alone on phones, which show no list', async () => {
    const { result } = renderHook(() => useDayEntries('2026-12-24', { withExpenses: false }))
    await waitFor(() => expect(result.current.nextNumber).toBe(3))
    expect(api.listBetween).toHaveBeenCalledOnce()
    expect(result.current.expenses).toBeNull()
  })

  it('never shows the rows of one day under another', async () => {
    const { result, rerender } = renderHook(({ day }) => useDayEntries(day, { withExpenses: true }), { initialProps: { day: '2026-12-24' } })
    await waitFor(() => expect(result.current.records).toHaveLength(2))
    api.listBetween.mockResolvedValue(ok([]))
    rerender({ day: '2026-12-23' })
    expect(result.current.records).toBeNull()
    await waitFor(() => expect(result.current.records).toEqual([]))
    expect(result.current.nextNumber).toBe(1)
  })

  it('says when it could not load, and asks again', async () => {
    api.listBetween.mockResolvedValue(err(appError('NETWORK')))
    const { result } = renderHook(() => useDayEntries('2026-12-24', { withExpenses: true }))
    await waitFor(() => expect(result.current.error).toBeTruthy())
    expect(result.current.records).toBeNull()
    api.listBetween.mockResolvedValue(ok([]))
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.records).toEqual([]))
    expect(result.current.error).toBeUndefined()
  })
})
