import { AppLink } from '@/components/ui/AppLink'
import { buttonClassName } from '@/components/ui/Button'
import { Gate } from '@/components/shop/Gate'
import { GatePictureLater } from '@/components/shop/GatePictureLater'

// screen-specifications.md §7
export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh grid-cols-1">
      <Gate scene="lost" picture={<GatePictureLater scene="lost" />}>
        <h1 className="text-title text-text">ไม่พบหน้านี้</h1>
        <p className="mt-2 mb-4 text-body text-text-secondary">ลิงก์อาจไม่ถูกต้องหรือถูกย้ายไปแล้ว</p>
        <AppLink href="/" className={buttonClassName({ size: 'lg', fullWidth: true })}>
          กลับภาพรวม
        </AppLink>
      </Gate>
    </main>
  )
}
