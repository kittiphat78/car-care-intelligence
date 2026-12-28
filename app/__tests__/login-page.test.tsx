import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/features/auth/components/LoginForm', () => ({ LoginForm: () => <form aria-label="เข้าสู่ระบบ" /> }))

import LoginPage from '../(auth)/login/page'

describe('login page', () => {
  it('says which app this is and has the form, nothing else', () => {
    render(<LoginPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'ล้างขัด' })).toBeInTheDocument()
    expect(screen.getByText('แอปจัดการร้านล้างรถ')).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'เข้าสู่ระบบ' })).toBeInTheDocument()
    // No list of what the app can do, no "online" pill (approved wording, 2026-12-29)
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.queryByText('ออนไลน์')).toBeNull()
  })
})
