'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { buttonClassName } from '@/components/ui/Button'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { Icon } from '@/components/ui/Icon'
import { withLogoutParam } from '@/components/patterns/nav/items'
import { useTheme, type Theme } from '@/components/patterns/theme'
import { pushOnPlainClick } from '@/lib/url-state'
import { MoreFrame } from './MoreFrame'

// screen-specifications.md §6 — /more

const THEMES = [
  { value: 'light', label: 'สว่าง', icon: 'sun' },
  { value: 'dark', label: 'มืด', icon: 'moon' },
] as const satisfies ReadonlyArray<{ value: Theme; label: string; icon: string }>

export function MoreScreen({ email }: { email: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { theme, setTheme } = useTheme()

  return (
    <MoreFrame
      theme={(labelId) => <ChoiceGroup<Theme> variant="segment" labelledBy={labelId} options={THEMES} value={theme} onChange={(next) => next && setTheme(next)} className="w-52 max-w-full" />}
      email={email || '—'}
      signOut={
        // A plain link: it only adds ?logout=1 here, in the browser (lib/url-state.ts)
        <a href={withLogoutParam(pathname, searchParams.toString())} onClick={pushOnPlainClick} className={buttonClassName({ variant: 'secondary' })}>
          <Icon name="logout" />
          ออกจากระบบ
        </a>
      }
    />
  )
}
