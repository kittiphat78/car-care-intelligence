import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  usePathname: () => '/more',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}))

import { THEME_STORAGE_KEY } from '@/components/patterns/theme'
import { MoreSkeleton } from '../components/MoreFrame'
import { MoreScreen } from '../components/MoreScreen'

describe('เพิ่มเติม', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.setAttribute('data-theme', 'light')
  })

  it('shows both themes and changes to the chosen one at once', () => {
    render(<MoreScreen email="shop@example.com" />)
    const themes = within(screen.getByRole('radiogroup', { name: 'ธีม' }))
    expect(themes.getByRole('radio', { name: 'สว่าง' })).toBeChecked()

    fireEvent.click(themes.getByRole('radio', { name: 'มืด' }))
    expect(themes.getByRole('radio', { name: 'มืด' })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    // Choosing it again keeps it
    fireEvent.click(themes.getByRole('radio', { name: 'มืด' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  it('says whose account it is and asks before signing out', () => {
    render(<MoreScreen email="shop@example.com" />)
    expect(within(screen.getByRole('region', { name: 'บัญชี' })).getByText('shop@example.com')).toBeInTheDocument()
    // The question is a dialog over the page (LogoutDialog)
    expect(screen.getByRole('link', { name: 'ออกจากระบบ' })).toHaveAttribute('href', '/more?logout=1')
    expect(screen.getByRole('link', { name: 'กลับภาพรวม' })).toHaveAttribute('href', '/')
  })

  it('loads with its own headings in place and nothing to press but the way back', () => {
    const { container } = render(<MoreSkeleton />)
    expect(container.querySelector('[data-route-loading]')).not.toBeNull()
    expect(screen.getByText('กำลังเปิดหน้าเพิ่มเติม')).toBeInTheDocument()
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['เพิ่มเติม', 'การแสดงผล', 'บัญชี', 'ล้างขัด'])
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('aria-label'))).toEqual(['กลับภาพรวม'])
    expect(screen.queryByRole('radio')).toBeNull()
  })
})
