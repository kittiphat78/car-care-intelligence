'use client'

import { AppLink } from '@/components/ui/AppLink'
import { useEffect } from 'react'
import { reportError } from '@/lib/observability'
import { Button, buttonClassName } from '@/components/ui/Button'
import { Gate } from '@/components/shop/Gate'
import { GatePictureLater } from '@/components/shop/GatePictureLater'

// screen-specifications.md §7 — an unexpected error on a page. Saved data is safe;
// the reference (Next's digest) matches the server log entry.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('Application Error:', error)
    reportError(error)
  }, [error])

  return (
    <main id="main" className="grid min-h-dvh grid-cols-1">
      <Gate scene="broken" picture={<GatePictureLater scene="broken" />}>
        <div role="alert" className="grid grid-cols-1 gap-2">
          <h1 className="text-title text-text">เกิดข้อผิดพลาด</h1>
          <p className="text-body text-text-secondary">ข้อมูลที่บันทึกไว้แล้วไม่ได้รับผลกระทบ</p>
          {error.digest && (
            <p className="text-body text-text-secondary">
              รหัสอ้างอิง <b className="font-semibold text-text select-all">{error.digest}</b>
            </p>
          )}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2">
          <Button size="lg" leadingIcon="refresh" fullWidth onClick={() => reset()}>
            ลองอีกครั้ง
          </Button>
          <AppLink href="/" className={buttonClassName({ variant: 'secondary', size: 'lg', fullWidth: true })}>
            กลับภาพรวม
          </AppLink>
        </div>
      </Gate>
    </main>
  )
}
