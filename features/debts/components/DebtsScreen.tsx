'use client'

import { AppLink } from '@/components/ui/AppLink'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { bangkokToday } from '@/lib/time/bangkok'
import { toUserMessage } from '@/lib/errors'
import { reportAppError } from '@/lib/observability'
import type { Result } from '@/lib/result'
import { buttonClassName } from '@/components/ui/Button'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { useToast } from '@/components/ui/Toast'
import { EmptyState, ErrorState } from '@/components/patterns/EmptyState'
import { useOnline } from '@/components/patterns/StatusBar'
import { CustomerForm } from '@/features/customers/components/CustomerForm'
import { useCustomerDirectory } from '@/features/customers/hooks'
import { UNPAID_KEY, peek, seed, upToDate, type ServerData } from '@/lib/data-store'
import { pushUrl, replaceUrl, useUrlDialog } from '@/lib/url-state'
import { EditRecordSheet } from '@/features/records/components/EditRecordSheet'
import { useEditParam } from '@/features/records/useEditParam'
import type { Record as AppRecord } from '@/types'
import { loadUnpaidShared } from '../shared'
import { useOutbox, useReloadWhenSent, withOutboxIncome } from '@/features/records/outbox'
import { debtLabel, debtTotals, groupDebts, sortDebts, type DebtGroup, type DebtSort } from '../logic'
import { DebtList } from './DebtList'
import { ALONE, DebtsFrame, DebtsSkeleton, SortSkeleton } from './DebtsFrame'
import { SettleDialog } from './SettleDialog'
import { WallTotal } from './WallTotal'

// screen-specifications.md §3 — /debts?sort=amount|age&settle=<customer>
// The data and what the buttons do. DebtsFrame draws the page, DebtList the customers.

export function DebtsScreen({ initial = null }: { initial?: ServerData<Result<AppRecord[]>> | null } = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const toast = useToast()
  const online = useOnline()
  // The last list this tab saw (here or on the dashboard) at once, a fresh copy right after (lib/data-store.ts)
  // Opened from the server: its list, kept for the next visit (3e, ADR-31)
  const [unpaid, setUnpaid] = useState<Result<AppRecord[]> | null>(() => {
    const came = upToDate(UNPAID_KEY, initial)
    if (came?.value.ok) seed(UNPAID_KEY, came.value, came.takenAt)
    return peek<Result<AppRecord[]>>(UNPAID_KEY) ?? came?.value ?? null
  })
  const [billing, setBilling] = useState<string | null>(null)
  const settleOpenedHere = useRef(false)
  const today = bangkokToday()

  /** `fresh`: not the request already running (it may have started before a change) */
  const load = useCallback(async (fresh: boolean) => {
    const result = await loadUnpaidShared({ fresh })
    if (!result.ok) reportAppError(result.error)
    setUnpaid(result)
  }, [])

  useEffect(() => {
    // Initial load (joins the dashboard's if it is still running); the result arrives after this effect
    void load(false)
  }, [load])

  // The nav badge comes from the server layout, so it needs router.refresh(). Not while
  // the settle dialog is closing: a refresh sent then is for the old /debts?settle= URL,
  // and when Safari (WebKit) cancels it because the page is left, Next.js replays it as a
  // full page load of that URL, taking the user back to /debts?settle= (D-12). So the
  // refresh waits until ?settle= has left the URL. aria-busy says the page is updating.
  const [refreshing, startRefresh] = useTransition()
  const [refreshAfterClose, setRefreshAfterClose] = useState(false)
  const settleOpen = useRef(false)

  /** Reload this page and the nav badge */
  const reload = useCallback(() => {
    void load(true)
    if (settleOpen.current) setRefreshAfterClose(true)
    else startRefresh(() => router.refresh())
  }, [load, router])

  // Unpaid rows still on their way are owed too (ADR-30); the database's copy follows
  const outbox = useOutbox()
  const owed = useMemo(() => (unpaid?.ok ? withOutboxIncome(unpaid.data, outbox, (row) => row.payment_status === 'unpaid') : null), [unpaid, outbox])
  // load(false) joins the reload a settle already started instead of asking twice
  useReloadWhenSent(useCallback(() => void load(false), [load]))

  const sort: DebtSort = searchParams.get('sort') === 'age' ? 'age' : 'amount'
  const groups = useMemo(() => (owed ? sortDebts(groupDebts(owed, today), sort) : []), [owed, sort, today])
  const totals = debtTotals(groups)
  const records = owed ?? []
  const edit = useEditParam({ income: records, ready: unpaid !== null })

  // Customer directory: a call button for each customer (US-10), "เพิ่มเบอร์" when not in it yet
  const directory = useCustomerDirectory()
  const addCustomer = useUrlDialog('customer')
  const [addFor, setAddFor] = useState<DebtGroup | null>(null)

  // ── URL helpers ──
  const withParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value === null) params.delete(key)
    else params.set(key, value)
    const query = params.toString()
    return query ? `${pathname}?${query}` : pathname
  }

  const settleKey = searchParams.get('settle')
  const settling = settleKey ? (groups.find((g) => g.key === settleKey) ?? null) : null

  useEffect(() => {
    settleOpen.current = settleKey !== null
    if (settleKey !== null || !refreshAfterClose) return
    // The dialog has closed: now refresh for /debts
    setRefreshAfterClose(false)
    startRefresh(() => router.refresh())
  }, [settleKey, refreshAfterClose, router])

  function openSettle(g: DebtGroup) {
    settleOpenedHere.current = true
    pushUrl(withParam('settle', g.key))
  }

  function closeSettle() {
    if (settleOpenedHere.current) {
      settleOpenedHere.current = false
      router.back()
    } else {
      replaceUrl(withParam('settle', null))
    }
  }

  async function bill(g: DebtGroup) {
    setBilling(g.key)
    try {
      const { makeBill, saveBill, sendBill } = await import('@/lib/bill')
      const file = await makeBill(g.items, g.name)
      // The bill is there: the button is free again while the phone shows its share sheet
      setBilling(null)
      const sent = await sendBill(file)
      // Closed without choosing where to send it: the bill can still be kept
      toast.success(`สร้างบิล ${debtLabel(g)} แล้ว`, sent === 'closed' ? { action: { label: 'ดาวน์โหลด', onClick: () => saveBill(file) } } : undefined)
    } catch (e) {
      console.error('[Debts] Bill error:', e)
      toast.error('สร้างบิลไม่สำเร็จ', { action: { label: 'ลองอีกครั้ง', onClick: () => void bill(g) } })
    } finally {
      setBilling((busy) => (busy === g.key ? null : busy))
    }
  }

  return (
    <>
      <DebtsFrame
        busy={refreshing || refreshAfterClose}
        total={<WallTotal totals={unpaid === null ? undefined : unpaid.ok ? totals : null} />}
        sort={
          unpaid === null ? (
            <SortSkeleton />
          ) : groups.length > 1 ? (
            <ChoiceGroup
              variant="segment"
              label="เรียงตาม"
              value={sort}
              onChange={(v) => v && replaceUrl(withParam('sort', v === 'amount' ? null : v))}
              options={[
                { value: 'amount', label: 'ยอดมากสุด' },
                { value: 'age', label: 'ค้างนานสุด' },
              ]}
            />
          ) : null
        }
      >
        {unpaid === null ? (
          <DebtsSkeleton />
        ) : !unpaid.ok ? (
          <ErrorState title="โหลดรายการค้างชำระไม่สำเร็จ" message={toUserMessage(unpaid.error)} onRetry={reload} className={ALONE} />
        ) : groups.length === 0 ? (
          <EmptyState
            title="ไม่มียอดค้าง"
            action={
              <AppLink href="/" className={buttonClassName({ variant: 'secondary' })}>
                กลับภาพรวม
              </AppLink>
            }
            className={ALONE}
          >
            ทุกรายการชำระแล้ว
          </EmptyState>
        ) : (
          <DebtList
            groups={groups}
            online={online}
            billing={billing}
            customers={directory.customers}
            findingCustomers={directory.result === null}
            onBill={(g) => void bill(g)}
            onSettle={openSettle}
            onOpenRow={(r) => edit.open('income', r.id)}
            onAddCustomer={(g) => {
              setAddFor(g)
              addCustomer.open('new')
            }}
          />
        )}
      </DebtsFrame>

      <SettleDialog group={settling} onClose={closeSettle} onSettled={reload} />
      <EditRecordSheet target={edit.target} onClose={edit.close} onChanged={reload} />
      <CustomerForm
        open={addCustomer.value === 'new' && directory.customers !== null}
        customer={null}
        start={addFor ? { name: addFor.name, plates: addFor.plates } : undefined}
        customers={directory.customers ?? []}
        userId={null}
        onClose={addCustomer.close}
        onReload={() => void directory.reload()}
        onSaved={() => {
          addCustomer.close()
          void directory.reload()
        }}
      />
    </>
  )
}
