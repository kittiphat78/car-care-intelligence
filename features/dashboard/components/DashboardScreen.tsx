'use client'

import { AppLink } from '@/components/ui/AppLink'
import { memo, useDeferredValue, useEffect, useId, useMemo, useState } from 'react'
import { bangkokParts, formatBangkok, startOfBangkokDay } from '@/lib/time/bangkok'
import { toUserMessage } from '@/lib/errors'
import { buttonClassName, Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { SkeletonGroup, SkeletonRow } from '@/components/ui/Skeleton'
import { EmptyState, ErrorState } from '@/components/patterns/EmptyState'
import { IncomeRow } from '@/features/records/components/RecordRow'
import { EditRecordDialog } from '@/features/records/components/EditRecordDialog'
import { useEditParam } from '@/features/records/useEditParam'
import { takeLastSaved } from '@/features/records/hooks'
import { useOutbox, useReloadWhenSent } from '@/features/records/outbox'
import type { ServerData } from '@/lib/data-store'
import { useDashboardData, type ServerDashboard } from '../hooks'
import { dashboardWithOutbox, periodWithPending } from '../outbox-view'
import { customersThisMonth, greeting, newestFirst, periodTotals, toCustomerBreakdown, toDebtSummary, toStats } from '../logic'
import { ChartCard } from './ChartCard'
import { CardHeader, CustomerBreakdownCard, DebtSummaryCard, DebtSummarySkeleton, MoneyHero } from './cards'
import { PeriodCards, QuickLinks, StatusPills, TodaySplit } from './highlights'

// The parts below today's figures and list follow at low priority (useDeferredValue in the
// screen). memo() lets them skip the urgent render, so the list paints first: after saving a
// car, the new row is what people look for (saving took +66 ms on a slow phone otherwise, G-04)
const LateStatusPills = memo(StatusPills)
const LatePeriodCards = memo(PeriodCards)
const LateQuickLinks = memo(QuickLinks)
const LateTodaySplit = memo(TodaySplit)
const LateChartCard = memo(ChartCard)
const LateCustomerBreakdownCard = memo(CustomerBreakdownCard)
import { RainAlert, WeatherDetail, WeatherStrip, useDashboardWeather, useWeatherDetail } from './Weather'

// screen-specifications.md §2 — "/" ภาพรวมวันนี้

const FIRST_ROWS = 10
const HIGHLIGHT_MS = 2000

const messageOf = <T,>(r: { ok: true; data: T } | { ok: false; error: Parameters<typeof toUserMessage>[0] } | undefined) =>
  r && !r.ok ? toUserMessage(r.error) : undefined

export function DashboardScreen({ email, initial = null }: { email: string; initial?: ServerData<ServerDashboard> | null }) {
  const { day, data: loaded, loading, refreshing, loadedAt, startedAt, refresh } = useDashboardData(initial)
  // Rows still on their way count everywhere at once (ADR-30); the database's copy follows
  const outbox = useOutbox()
  const shown = useMemo(() => (loaded ? dashboardWithOutbox(loaded, outbox, day, startedAt) : null), [loaded, outbox, day, startedAt])
  const data = shown?.data ?? null
  useReloadWhenSent(refresh)
  const { weather, refetch: refetchWeather, isRefetching: weatherRefreshing } = useDashboardWeather()
  const weatherDetail = useWeatherDetail()
  const [showAll, setShowAll] = useState(false)
  const [highlight, setHighlight] = useState<string | null>(null)
  const listId = useId()

  // ── Derived ──
  const stats = data?.today.ok ? toStats(data.today.data) : null
  const records = useMemo(() => (data?.todayRecords.ok ? newestFirst(data.todayRecords.data) : []), [data])
  const debt = data?.unpaidRecords.ok ? toDebtSummary(data.unpaidRecords.data) : null
  const visible = showAll ? records : records.slice(0, FIRST_ROWS)

  // ── Derived, low priority: everything below today's figures and list ──
  // Glass home (ADR-28): figures from the same data, nothing extra is loaded.
  // null = still loading · undefined = that part failed (shown as —)
  const lateShown = useDeferredValue(shown)
  const lateParts = useMemo(() => {
    const late = lateShown?.data
    const pending = lateShown?.pending
    const lateStats = late?.today.ok ? toStats(late.today.data) : null
    const lateDebt = late?.unpaidRecords.ok ? toDebtSummary(late.unpaidRecords.data) : null
    const customerRows = late ? (late.customers.ok ? late.customers.data : undefined) : null
    const periods = customerRows ? periodTotals(customerRows) : customerRows
    return {
      stats: lateStats,
      customers: late?.customers.ok ? toCustomerBreakdown(late.customers.data) : null,
      series: late?.series.ok ? late.series.data : null,
      customersMonth: customerRows ? customersThisMonth(customerRows) : customerRows,
      debt: late ? (lateDebt ?? undefined) : null,
      today: lateStats ? { total: lateStats.todayTotalIncome, washCount: lateStats.washCount, polishCount: lateStats.polishCount } : late && !late.today.ok ? undefined : null,
      week: periods === undefined ? undefined : periods && pending ? periodWithPending(periods.week, pending) : null,
      month: periods === undefined ? undefined : periods && pending ? periodWithPending(periods.month, pending) : null,
      seriesError: messageOf(late?.series),
      customersError: messageOf(late?.customers),
    }
  }, [lateShown])

  // ── Highlight the record just saved on /add, once ──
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

  // ── Edit dialog in the URL (?edit=income:<id>) so the back button closes it ──
  const edit = useEditParam({ income: records, ready: !loading })

  const dateLine = formatBangkok(startOfBangkokDay(day), { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
  const updatedAt = loadedAt ? formatBangkok(loadedAt, { hour: '2-digit', minute: '2-digit', hour12: false }) : null

  return (
    <div className="grid grid-cols-1 gap-4 pb-4">
      <header className="flex flex-wrap items-end justify-between gap-3 pt-6">
        <div className="min-w-0">
          <p className="text-caption text-text-secondary">{dateLine}</p>
          <h1 className="text-title text-text">
            ภาพรวม<span className="text-gradient">วันนี้</span>
          </h1>
          {email && (
            <p className="hidden text-caption text-text-tertiary lg:block">
              {greeting(bangkokParts(new Date()).hour)}, {email.split('@')[0]}
            </p>
          )}
        </div>
        {/* On phones the buttons always have their own line, kept to the right. Before,
            they shared the title's line until the weather and the update time arrived,
            then wrapped and pushed every card down (CLS 0.5, Step 09 O-08). They may wrap
            under each other only when they cannot fit (large text): before, the page grew
            sideways and the update button went off screen */}
        <div className="flex flex-wrap items-center gap-2 max-md:basis-full max-md:justify-end">
          <WeatherStrip weather={weather} onOpen={weatherDetail.show} />
          <Button
            variant="secondary"
            onClick={() => {
              refresh()
              refetchWeather()
            }}
            leadingIcon="refresh"
            isLoading={refreshing}
            loadingText="กำลังอัปเดต…"
            size="sm"
          >
            {updatedAt ? `อัปเดต ${updatedAt}` : 'อัปเดต'}
            <span className="sr-only">{updatedAt ? ' น. (โหลดข้อมูลใหม่)' : ' (โหลดข้อมูลใหม่)'}</span>
          </Button>
        </div>
      </header>

      <RainAlert weather={weather} />

      <LateStatusPills customersMonth={lateParts.customersMonth} debt={lateParts.debt} />

      {/* On PC: the period cards on top, then two columns that each stack their own cards
          from the top (QA DEF-17). Rows shared across the columns left a gap under the
          shorter card, first under the list of today, then under today's money.
          On phones the column boxes are display: contents, so every card is an item of
          the one grid and order-* keeps them in reading order. */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="max-lg:order-2 lg:col-span-12">
          <LatePeriodCards today={lateParts.today} week={lateParts.week} month={lateParts.month} />
        </div>

        <div className="contents lg:col-span-7 lg:flex lg:flex-col lg:gap-4">
          <div className="max-lg:order-1">
            <MoneyHero stats={stats} error={messageOf(data?.today)} onRetry={refresh} />
          </div>
          <Card as="section" aria-labelledby={listId} className="max-lg:order-5">
            <CardHeader id={listId} title={`รายการวันนี้${records.length ? ` (${records.length})` : ''}`}>
              <AppLink href="/add" className={buttonClassName({ variant: 'ghost' })}>
                <Icon name="plus" />
                บันทึก
              </AppLink>
            </CardHeader>
            {loading ? (
              <SkeletonGroup className="grid grid-cols-1 divide-y divide-border">
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </SkeletonGroup>
            ) : !data!.todayRecords.ok ? (
              <ErrorState message={messageOf(data!.todayRecords)} onRetry={refresh} />
            ) : records.length === 0 ? (
              <EmptyState
                icon="car"
                title="ยังไม่มีงานวันนี้"
                action={
                  <AppLink href="/add" className={buttonClassName({})}>
                    <Icon name="plus" />
                    บันทึกรายการแรก
                  </AppLink>
                }
              />
            ) : (
              <>
                <ul className="-mx-2 grid grid-cols-1 divide-y divide-border">
                  {visible.map((r) => (
                    <li key={r.id}>
                      <IncomeRow record={r} highlight={!!highlight && r.client_request_id === highlight} onOpen={(row) => edit.open('income', row.id)} />
                    </li>
                  ))}
                </ul>
                {records.length > FIRST_ROWS && (
                  <Button variant="ghost" fullWidth onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="mt-2">
                    {showAll ? 'แสดงน้อยลง' : `ดูทั้งหมด (${records.length})`}
                  </Button>
                )}
              </>
            )}
          </Card>
          <div className="max-lg:order-6">
            <LateChartCard series={lateParts.series} today={day} error={lateParts.seriesError} onRetry={refresh} />
          </div>
        </div>

        <div className="contents lg:col-span-5 lg:flex lg:flex-col lg:gap-4">
          <div className="empty:hidden max-lg:order-3">
            {loading && <DebtSummarySkeleton />}
            {debt && <DebtSummaryCard debt={debt} />}
            {data && !data.unpaidRecords.ok && (
              <Card tone="warning">
                <ErrorState title="โหลดยอดค้างชำระไม่สำเร็จ" message={messageOf(data.unpaidRecords)} onRetry={refresh} />
              </Card>
            )}
          </div>
          <LateQuickLinks debt={lateParts.debt ?? null} className="max-lg:order-4" />
          <div className="max-lg:order-7">
            <LateTodaySplit stats={lateParts.stats} />
          </div>
          <div className="max-lg:order-8">
            <LateCustomerBreakdownCard items={lateParts.customers} error={lateParts.customersError} onRetry={refresh} />
          </div>
        </div>
      </div>

      <EditRecordDialog target={edit.target} onClose={edit.close} onChanged={refresh} />
      <WeatherDetail
        open={weatherDetail.open}
        onClose={weatherDetail.hide}
        weather={weather}
        onRefresh={refetchWeather}
        refreshing={weatherRefreshing}
      />
    </div>
  )
}
