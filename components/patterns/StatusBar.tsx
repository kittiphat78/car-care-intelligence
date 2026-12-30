'use client'

import { useSyncExternalStore } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'

// Lines at the very top: no internet, and the marker of every system that is not production
// (ADR-12). Values are fixed at build. A working connection says nothing.
const APP_ENV = process.env.NEXT_PUBLIC_APP_ENV ?? 'development'
const DATABASE = process.env.NEXT_PUBLIC_APP_DATABASE ?? 'unknown'

const ENV_LABELS: Record<string, string> = {
  preview: 'ระบบทดสอบ',
  development: 'เครื่องนักพัฒนา',
}

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true)
}

/** Which system this is, and whose data it works on; nothing on production */
function envParts(appEnv: string, database: string): { name: string; data: string } | null {
  if (appEnv === 'production') return null
  return {
    name: ENV_LABELS[appEnv] ?? appEnv,
    data: database === 'production' ? 'กำลังใช้ฐานข้อมูลจริงของร้าน' : 'ข้อมูลในหน้านี้ไม่ใช่ข้อมูลจริง',
  }
}

export function envLabel(appEnv: string, database: string): string | null {
  const env = envParts(appEnv, database)
  return env && `${env.name} ${env.data}`
}

const LINE = 'flex min-h-10 items-center justify-center gap-2 px-4 py-2 text-center text-body leading-snug'

export function StatusBar({ appEnv = APP_ENV, database = DATABASE }: { appEnv?: string; database?: string }) {
  const online = useOnline()
  const env = envParts(appEnv, database)
  if (online && !env) return null

  return (
    // Under the clock of an iPhone, not behind it (AppShell colours that strip)
    <div role="status" className="sticky top-[env(safe-area-inset-top,0px)] z-30">
      {!online && (
        <p className={cn(LINE, 'bg-notice text-on-notice')}>
          <Icon name="no-net" />
          <span>
            <b className="font-semibold">ไม่มีอินเทอร์เน็ต</b> รายการที่บันทึกแล้วไม่หาย
          </span>
        </p>
      )}
      {env && (
        <p className={cn(LINE, database === 'production' ? 'bg-danger text-on-primary' : 'border-b border-eave bg-env-banner text-on-env-banner')}>
          <span>
            <b className="font-semibold">{env.name}</b> {env.data}
          </span>
        </p>
      )}
    </div>
  )
}
