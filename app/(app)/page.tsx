import type { Metadata } from 'next'
import { Suspense } from 'react'
import { fromServer } from '@/lib/server-data'
import { bangkokToday } from '@/lib/time/bangkok'
import { loadDashboard } from '@/features/dashboard/api'
import { DashboardScreen } from '@/features/dashboard/components/DashboardScreen'

export const metadata: Metadata = { title: 'ภาพรวม' }

export default async function DashboardPage() {
  // The figures come with the page (3e, ADR-31); the screen loads them itself if this fails
  const initial = await fromServer(async (client) => {
    const day = bangkokToday()
    return { day, data: await loadDashboard(day, undefined, client) }
  })
  return (
    <Suspense fallback={null}>
      <DashboardScreen initial={initial} />
    </Suspense>
  )
}
