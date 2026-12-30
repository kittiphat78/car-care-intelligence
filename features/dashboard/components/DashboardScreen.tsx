'use client'

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { AppLink } from '@/components/ui/AppLink'
import { Icon, Spinner } from '@/components/ui/Icon'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ErrorState } from '@/components/patterns/EmptyState'
import { PageBody, PageHeader } from '@/components/patterns/PageHeader'
import { Queue } from '@/components/shop/Yard'
import { EditRecordSheet } from '@/features/records/components/EditRecordSheet'
import { tapIncome } from '@/features/records/components/RecordRow'
import { useEditParam } from '@/features/records/useEditParam'
import { takeLastSaved } from '@/features/records/hooks'
import { useOutbox, useReloadWhenSent } from '@/features/records/outbox'
import { cn } from '@/lib/cn'
import { toUserMessage } from '@/lib/errors'
import { useHydrated } from '@/lib/use-hydrated'
import { WIDE, useMediaQuery } from '@/lib/use-media-query'
import type { Result } from '@/lib/result'
import type { ServerData } from '@/lib/data-store'
import { formatBangkok } from '@/lib/time/bangkok'
import type { Record as AppRecord } from '@/types'
import { useDashboardData, type ServerDashboard } from '../hooks'
import { dashboardWithOutbox, periodWithPending } from '../outbox-view'
import { customersThisMonth, dayName, newestFirst, periodTotals, toCustomerBreakdown, toDebtSummary, toStats } from '../logic'
import { CustomersCard } from './CustomersCard'
import { HomeFrame } from './HomeFrame'
import { MoneyCard } from './MoneyCard'
import { NetSign } from './NetSign'
import { OweSign, OweStrip } from './Owed'
import { TodayList } from './TodayList'
import { TOOL } from './tool'
import { WeatherBox, WeatherButton, useDashboardWeather } from './Weather'
import { YardToday, toParked } from './YardToday'

// "/" ภาพรวม: the shop today. Net cash, what is owed and the cars of the day come first and
// follow a save at once; income by day and by customer come after them, a moment later.

const HIGHLIGHT_MS = 2000

const messageOf = <T,>(r: Result<T> | undefined) => (r && !r.ok ? toUserMessage(r.error) : undefined)

export function DashboardScreen({ initial = null }: { initial?: ServerData<ServerDashboard> | null }) {
  const { day, data: loaded, refreshing, loadedAt, startedAt, refresh } = useDashboardData(initial)
  // Rows still on their way count everywhere at once (ADR-30); the database's copy follows
  const outbox = useOutbox()
  const shown = useMemo(() => (loaded ? dashboardWithOutbox(loaded, outbox, day, startedAt) : null), [loaded, outbox, day, startedAt])
  const data = shown?.data ?? null
  useReloadWhenSent(refresh)
  const weather = useDashboardWeather()
  const [weatherOpen, setWeatherOpen] = useState(false)

  // ── What people look at first ──
  const stats = useMemo(() => (data?.today.ok ? toStats(data.today.data) : null), [data])
  const records = useMemo(() => (data?.todayRecords.ok ? newestFirst(data.todayRecords.data) : null), [data])
  const cars = useMemo(() => toParked(records ?? []), [records])
  const debt = useMemo(() => (data?.unpaidRecords.ok ? toDebtSummary(data.unpaidRecords.data) : null), [data])

  // ── Income by day and by customer, at low priority: useDeferredValue here and memo() on the
  // two cards let the new row paint first after a save (it took +66 ms on a slow phone, G-04) ──
  // null = still loading · undefined = that part failed (shown as —)
  // Opened by a tap on a phone, where they are below the first screen: that screen first, they
  // follow at once. (Not on the page the server sent: it has them already)
  const belowTheFold = !useMediaQuery(WIDE)
  const tapped = useHydrated()
  const lateShown = useDeferredValue(shown, tapped && belowTheFold ? null : shown)
  const late = useMemo(() => {
    const parts = lateShown?.data
    const rows = parts ? (parts.customers.ok ? parts.customers.data : undefined) : null
    const periods = rows ? periodTotals(rows) : rows
    const withToday = (key: 'week' | 'month') => (periods && lateShown ? periodWithPending(periods[key], lateShown.pending) : (periods as null | undefined))
    return {
      stats: parts ? (parts.today.ok ? toStats(parts.today.data) : undefined) : null,
      week: withToday('week'),
      month: withToday('month'),
      customersMonth: rows ? customersThisMonth(rows) : rows,
      customers: rows ? toCustomerBreakdown(rows) : null,
      series: parts?.series.ok ? parts.series.data : null,
      seriesError: messageOf(parts?.series),
      customersError: messageOf(parts?.customers),
    }
  }, [lateShown])

  // ── The car just saved on /add is marked for a moment, once ──
  const [highlight, setHighlight] = useState<string | null>(null)
  useEffect(() => {
    if (!data?.todayRecords.ok) return
    const id = takeLastSaved()
    if (!id) return
    // Set from a value outside React (sessionStorage) when the list first arrives
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHighlight(id)
    const timer = setTimeout(() => setHighlight(null), HIGHLIGHT_MS)
    return () => clearTimeout(timer)
  }, [data])

  // ── The edit dialog lives in the URL (?edit=income:<id>), so the back button closes it ──
  const { target, open: openEdit, close: closeEdit } = useEditParam({ income: records ?? [], ready: data !== null })
  const openRow = useCallback((row: AppRecord) => openEdit('income', row.id), [openEdit])
  const openCar = (id: string) => {
    const row = records?.find((r) => r.id === id)
    if (row) tapIncome(row, openRow)
  }

  // ── "อัปเดตข้อมูลแล้ว" only when somebody asked, and everything came ──
  const toast = useToast()
  const asked = useRef(false)
  const complete = !!loaded && Object.values(loaded).every((part) => part.ok)
  useEffect(() => {
    if (refreshing || !asked.current) return
    asked.current = false
    if (complete) toast.success('อัปเดตข้อมูลแล้ว')
  }, [refreshing, complete, toast])
  const refreshAll = () => {
    if (refreshing) return
    asked.current = true
    refresh()
    weather.refetch()
  }

  const title = <Today day={day} />
  const tools = (
    <>
      <WeatherButton weather={weather.weather} failed={weather.failed} onOpen={() => setWeatherOpen(true)} />
      <RefreshButton at={loadedAt} running={refreshing} onClick={refreshAll} />
      {/* From 1000px it is in the side menu */}
      <AppLink href="/more" aria-label="เพิ่มเติม" className={cn(TOOL, 'lg:hidden')}>
        <Icon name="more" size="lg" />
      </AppLink>
    </>
  )
  const dialogs = (
    <>
      <EditRecordSheet target={target} onClose={closeEdit} onChanged={refresh} />
      <WeatherBox {...weather} open={weatherOpen} onClose={() => setWeatherOpen(false)} />
    </>
  )

  // Nothing came at all: say it once, not in five places
  if (data && Object.values(data).every((part) => !part.ok))
    return (
      <>
        <PageHeader title={title} action={<div className="flex flex-wrap gap-x-1 md:[--color-text:var(--color-on-wall-2)]">{tools}</div>} />
        <PageBody>
          <ErrorState title="โหลดยอดวันนี้ไม่สำเร็จ" message={messageOf(data.today)} onRetry={refreshAll} retrying={refreshing} />
        </PageBody>
        {dialogs}
      </>
    )

  const loading = data === null
  const retry = { onRetry: refresh, retrying: refreshing }
  const owed = { debt, error: messageOf(data?.unpaidRecords), ...retry }
  return (
    <>
      <HomeFrame
        title={title}
        tools={tools}
        doors={loading ? 'shut' : 'open'}
        net={<NetSign stats={stats} error={messageOf(data?.today)} {...retry} />}
        oweSign={<OweSign {...owed} />}
        oweStrip={<OweStrip {...owed} />}
        queue={<Queue cars={cars} onOpen={openCar} className="h-29" />}
        yard={<YardToday cars={cars} records={records} loading={loading} onOpen={openCar} />}
        list={<TodayList records={records} stats={stats} error={messageOf(data?.todayRecords)} {...retry} highlight={highlight} onOpen={openRow} />}
        money={
          <MoneyCard
            today={day}
            stats={late.stats}
            week={late.week}
            month={late.month}
            customersMonth={late.customersMonth}
            series={late.series}
            seriesError={late.seriesError}
            onRetry={refresh}
            retrying={!!late.seriesError && refreshing}
          />
        }
        customers={<CustomersCard today={day} items={late.customers} error={late.customersError} onRetry={refresh} retrying={!!late.customersError && refreshing} />}
      />
      {dialogs}
    </>
  )
}

/** "พฤ. 24 ธ.ค. 2569"; on the narrowest phones the year gives its place to the buttons */
function Today({ day }: { day: string }) {
  return (
    <>
      <span className="sr-only">ภาพรวม</span> {dayName(day)}{' '}
      <span className="max-[24.1rem]:hidden">{Number(day.slice(0, 4)) + 543}</span>
    </>
  )
}

/** The time of the figures on screen; a press asks for new ones */
function RefreshButton({ at, running, onClick }: { at: Date | null; running: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-disabled={running || undefined} aria-busy={running || undefined} className={TOOL}>
      {running ? <Spinner /> : <Icon name="refresh" />}
      <span className="sr-only">{running ? 'กำลังอัปเดต' : 'อัปเดตข้อมูล'}</span>{' '}
      {at ? (
        <span>
          <span className="sr-only">ล่าสุด</span> {formatBangkok(at, { hour: '2-digit', minute: '2-digit', hour12: false })}
        </span>
      ) : (
        <Skeleton className="h-4 w-10 md:[--sk:var(--color-sk-air)]" />
      )}
    </button>
  )
}
