import type { Metadata } from 'next'
import { Gate } from '@/components/shop/Gate'
import { GatePicture } from '@/components/shop/GatePicture'
import { LoginForm } from '@/features/auth/components/LoginForm'

export const metadata: Metadata = { title: 'เข้าสู่ระบบ' }

const VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? ''

// No navigation here: the shop with its doors down, its name on the sign, and the form
export default function LoginPage() {
  return (
    <Gate scene="shut" picture={<GatePicture scene="shut" />}>
      <h1 className="text-title text-text">เข้าสู่ระบบ</h1>
      {/* The picture says it to everybody else */}
      <p className="sr-only">ล้างขัด แอปจัดการร้านล้างรถ</p>
      <div className="mt-4">
        <LoginForm />
      </div>
      <div className="mt-4 text-center text-body text-text-secondary">
        <p>
          ลืมรหัสผ่าน <span className="inline-block">ติดต่อผู้ดูแลร้านเพื่อตั้งใหม่</span>
        </p>
        {VERSION && <p>เวอร์ชัน {VERSION}</p>}
      </div>
    </Gate>
  )
}
