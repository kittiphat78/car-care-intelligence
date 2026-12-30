import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/observability', () => ({ reportError: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch: vi.fn() }) }))

import ErrorPage from '../error'
import NotFound from '../not-found'

describe('error and 404 pages (screen-specifications.md §7)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('says saved data is safe, shows the reference and asks the server again', () => {
    const retry = vi.fn()
    const reset = vi.fn()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<ErrorPage error={Object.assign(new Error('boom'), { digest: 'abc123' })} retry={retry} reset={reset} />)
    expect(screen.getByRole('heading', { level: 1, name: 'เกิดข้อผิดพลาด' })).toBeInTheDocument()
    expect(screen.getByText('ข้อมูลที่บันทึกไว้แล้วไม่ได้รับผลกระทบ')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('รหัสอ้างอิง abc123')
    fireEvent.click(screen.getByRole('button', { name: 'ลองอีกครั้ง' }))
    expect(retry).toHaveBeenCalledOnce()
    expect(reset).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'กลับภาพรวม' })).toHaveAttribute('href', '/')
  })

  it('without a connection it draws the page again and stays in the app', () => {
    const retry = vi.fn()
    const reset = vi.fn()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    render(<ErrorPage error={new Error('boom')} retry={retry} reset={reset} />)
    fireEvent.click(screen.getByRole('button', { name: 'ลองอีกครั้ง' }))
    expect(reset).toHaveBeenCalledOnce()
    expect(retry).not.toHaveBeenCalled()
  })

  it('404 offers the way back', async () => {
    render(<NotFound />)
    // The sign in the picture is for the eye only
    expect((await screen.findByText('404')).closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'ไม่พบหน้านี้' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'กลับภาพรวม' })).toHaveAttribute('href', '/')
  })
})
