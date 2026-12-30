import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/features/auth/components/LoginForm', () => ({ LoginForm: () => <form aria-label="เข้าสู่ระบบ" /> }))

import LoginPage from '../(auth)/login/page'

describe('login page', () => {
  it('says which app this is and has the form, nothing else', () => {
    render(<LoginPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'เข้าสู่ระบบ' })).toBeInTheDocument()
    // On the sign of the shop for the eye, in words for a screen reader
    expect(screen.getByText('ล้างขัด').closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.getByText('ล้างขัด แอปจัดการร้านล้างรถ')).toBeInTheDocument()
    expect(screen.getByText(/^ลืมรหัสผ่าน/)).toHaveTextContent('ลืมรหัสผ่าน ติดต่อผู้ดูแลร้านเพื่อตั้งใหม่')
    expect(screen.getByRole('form', { name: 'เข้าสู่ระบบ' })).toBeInTheDocument()
    // No list of what the app can do, no "online" pill (approved wording, 2026-12-29)
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.queryByText('ออนไลน์')).toBeNull()
  })
})
