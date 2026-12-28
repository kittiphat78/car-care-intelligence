import type { Metadata } from 'next'
import { Card } from '@/components/ui/Card'
import { AppMark } from '@/components/shop/AppMark'
import { LoginForm } from '@/features/auth/components/LoginForm'

export const metadata: Metadata = { title: 'เข้าสู่ระบบ' }

const VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? ''

// No navigation here: the app's name and the form
export default function LoginPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-(--page-gutter) py-10">
      <div className="grid w-full max-w-100 grid-cols-1 gap-6">
        <header className="flex items-center gap-4">
          <AppMark className="size-14" />
          <div className="min-w-0">
            <h1 className="text-title-lg break-words text-text">ล้างขัด</h1>
            <p className="text-body break-words text-text-secondary">แอปจัดการร้านล้างรถ</p>
          </div>
        </header>
        <Card>
          <LoginForm />
        </Card>
        {VERSION && <p className="text-caption text-text-tertiary">เวอร์ชัน {VERSION}</p>}
      </div>
    </div>
  )
}
