'use client'

import { useId, type ReactNode } from 'react'
import { ShopFront } from '@/components/shop/ShopFront'
import { ShopScene } from '@/components/shop/ShopScene'
import { AppLink } from '@/components/ui/AppLink'
import { Icon } from '@/components/ui/Icon'
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton'
import { PageBody, PageHeader } from '@/components/patterns/PageHeader'
import { envLabel } from '@/components/patterns/StatusBar'

// เพิ่มเติม, one drawing for the page and for its loading state: how the app looks, whose account
// it is, and the shop itself with the version under it. One column on phones; from 700px two
// white cards under the roof.

const VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? ''
const ENV = envLabel(process.env.NEXT_PUBLIC_APP_ENV ?? 'development', process.env.NEXT_PUBLIC_APP_DATABASE ?? 'unknown')

const CARD = 'md:rounded-xl md:bg-surface md:p-5 md:shadow-elevation-1'

const PICTURE = 'relative h-52 rounded-xl [--far:8.75rem] [--front:min(18.75rem,88%)] [--mid:50%] [--road:2.75rem] lg:h-65 lg:[--front:min(22.5rem,94%)] 3xl:h-80 3xl:[--front:29rem]'

/** What it is called at the left, what it is set to at the right. With large text the second goes under the first */
const LINE = 'flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1'

export function MoreFrame({
  theme,
  email,
  signOut,
  loading = false,
}: {
  /** The choice of theme; gets the id of its visible name */
  theme: (labelId: string) => ReactNode
  email: ReactNode
  signOut: ReactNode
  /** Plain blocks where the account goes: the page is on its way */
  loading?: boolean
}) {
  const id = useId()
  const cards = (
    <>
      <div className={CARD}>
        <section aria-labelledby={`${id}look`}>
          <h2 id={`${id}look`} className="text-subheading text-text">
            การแสดงผล
          </h2>
          <div className={LINE}>
            <span id={`${id}theme`} className="text-body text-text-secondary">
              ธีม
            </span>
            {theme(`${id}theme`)}
          </div>
        </section>
        <section aria-labelledby={`${id}account`} className="mt-5 md:mt-4 md:border-t md:border-border md:pt-5">
          <h2 id={`${id}account`} className="text-subheading text-text">
            บัญชี
          </h2>
          <dl className={LINE}>
            <dt className="text-body text-text-secondary">อีเมล</dt>
            <dd className="min-w-0 text-body font-semibold wrap-anywhere text-text">{email}</dd>
          </dl>
          <p className="text-body text-text-secondary">
            ลืมรหัสผ่านหรือต้องการบัญชีใหม่ <span className="inline-block">ติดต่อผู้ดูแลร้าน</span>
          </p>
          <div className="mt-4 flex">{signOut}</div>
        </section>
      </div>
      <section aria-labelledby={`${id}app`} className={CARD}>
        <ShopScene front={<ShopFront doors={loading ? 'shut' : 'open'} />} className={PICTURE} />
        <h2 id={`${id}app`} className="mt-3 text-subheading text-text">
          ล้างขัด
        </h2>
        <div className="text-body text-text-secondary">
          {VERSION && <p>เวอร์ชัน {VERSION}</p>}
          {ENV && <p>{ENV}</p>}
        </div>
      </section>
    </>
  )
  // On a wide window the picture grows and the settings do not: a name and its value are one line
  const layout = 'grid grid-cols-1 gap-x-4 gap-y-6 md:grid-cols-2 md:items-start lg:grid-cols-[minmax(0,1fr)_26.25rem] 3xl:grid-cols-[43rem_minmax(0,1fr)]'
  return (
    <div data-route-loading={loading ? '' : undefined}>
      <PageHeader
        title="เพิ่มเติม"
        back={
          <AppLink href="/" aria-label="กลับภาพรวม" className="press focus-ring grid size-12 place-items-center rounded-md text-on-wall hover:bg-wall-deep">
            <Icon name="chevron-left" size="lg" />
          </AppLink>
        }
      />
      <PageBody className="max-w-none! md:pt-0!">
        {loading ? (
          <SkeletonGroup label="กำลังเปิดหน้าเพิ่มเติม" className={layout}>
            {cards}
          </SkeletonGroup>
        ) : (
          <div className={layout}>{cards}</div>
        )}
      </PageBody>
    </div>
  )
}

/** Line for line the size of what comes */
export function MoreSkeleton() {
  return (
    <MoreFrame
      loading
      theme={() => <Skeleton className="h-12 w-52 rounded-lg mouse:h-11" />}
      email={<Skeleton className="my-[0.1lh] h-[0.8lh] w-44" />}
      signOut={<Skeleton className="h-12 w-38 rounded-md mouse:h-11" />}
    />
  )
}
