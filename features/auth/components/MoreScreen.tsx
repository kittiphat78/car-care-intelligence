'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { Card } from '@/components/ui/Card'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Switch } from '@/components/ui/Switch'
import { buttonClassName } from '@/components/ui/Button'
import { PageBody, PageHeader } from '@/components/patterns/PageHeader'
import { useTheme } from '@/components/patterns/theme'
import { envLabel } from '@/components/patterns/StatusBar'
import { withLogoutParam } from '@/components/patterns/nav/items'
import { pushOnPlainClick } from '@/lib/url-state'

// screen-specifications.md §6 — /more

const VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? ''
const APP_ENV = process.env.NEXT_PUBLIC_APP_ENV ?? 'development'
const DATABASE = process.env.NEXT_PUBLIC_APP_DATABASE ?? 'unknown'

function Section({ title, icon, children }: { title: string; icon: IconName; children: React.ReactNode }) {
  return (
    <Card as="section" aria-label={title} className="grid grid-cols-1 gap-3">
      <h2 className="flex items-center gap-2 text-subheading text-text">
        <Icon name={icon} />
        {title}
      </h2>
      {children}
    </Card>
  )
}

export function MoreScreen({ email }: { email: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { theme, setTheme } = useTheme()
  const env = envLabel(APP_ENV, DATABASE)

  return (
    <>
      <PageHeader title="เพิ่มเติม" />
      <PageBody className="grid grid-cols-1 gap-4 md:max-w-140">
        <Section title="บัญชี" icon="user">
          <p className="min-w-0 text-body break-all text-text-secondary">{email || '—'}</p>
        </Section>

        <Section title="การแสดงผล" icon="sun">
          <Switch label="ธีมมืด" checked={theme === 'dark'} onChange={(dark) => setTheme(dark ? 'dark' : 'light')} />
        </Section>

        {/* A plain link: it only adds ?logout=1 here, in the browser (lib/url-state.ts) */}
        <a href={withLogoutParam(pathname, searchParams.toString())} onClick={pushOnPlainClick} className={buttonClassName({ variant: 'secondary', fullWidth: true })}>
          <Icon name="logout" />
          ออกจากระบบ
        </a>

        <p className="text-caption text-text-tertiary">
          ลืมรหัสผ่านหรือต้องการบัญชีใหม่ ติดต่อผู้ดูแลร้าน
          {VERSION && <span className="block">เวอร์ชัน {VERSION}</span>}
          {env && <span className="block">{env}</span>}
        </p>
      </PageBody>
    </>
  )
}
