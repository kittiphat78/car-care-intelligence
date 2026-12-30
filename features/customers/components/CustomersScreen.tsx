'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/patterns/EmptyState'
import { SearchField } from '@/components/patterns/fields'
import type { ServerData } from '@/lib/data-store'
import { toUserMessage } from '@/lib/errors'
import type { Result } from '@/lib/result'
import { liveUrlWith, replaceUrl, useUrlDialog, useUrlWith } from '@/lib/url-state'
import { useKeepEarlyTyping } from '@/lib/use-early-typing'
import { useHydrated } from '@/lib/use-hydrated'
import { useMediaQuery } from '@/lib/use-media-query'
import { useCustomerDirectory } from '../hooks'
import { searchCustomers } from '../logic'
import { setOpenedFromList } from '../memory'
import { fieldId } from '../schema'
import type { Customer } from '../types'
import { CustomerCard } from './CustomerCard'
import { CustomerForm } from './CustomerForm'
import { CustomerList, nameOf } from './CustomerList'
import { ALONE, CountSkeleton, CustomerColumns, CustomersFrame, CustomersSkeleton } from './CustomersFrame'

// docs/features/customer-directory.md §6.1–6.2 — /customers?q=<search>&who=<id>&new=1|search
// One search box for name, phone and plate. The search runs in the browser and the text
// is written to the URL without a server request (ADR-23). From 700px one customer stands
// beside the names: the one picked (`who`), or the best match of the search.

const URL_DELAY_MS = 300
/** Room for the names and one customer side by side (md) */
const BESIDE = '(min-width: 43.75rem)'

export function CustomersScreen({ userId, initial = null }: { userId: string; initial?: ServerData<Result<Customer[]>> | null }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const urlWith = useUrlWith()
  const { result, customers, reload, drop } = useCustomerDirectory({ initial })
  const form = useUrlDialog('new')
  const edit = useUrlDialog('edit')
  const [focusField, setFocusField] = useState<string | null>(null)
  const beside = useMediaQuery(BESIDE)

  // Type freely; the URL follows after a short pause (fewer history calls, Safari limits them)
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '')
  /** `enter`: when it was opened with Enter. The keyboard goes on in the card */
  const [picked, setPicked] = useState<{ id: string; enter?: number } | null>(() => {
    const who = searchParams.get('who')
    return who ? { id: who } : null
  })
  const search = useCallback((text: string) => {
    setQuery(text)
    // The best match shows at once
    setPicked(null)
  }, [])
  // Typed before React took over the page the server sent with the list (D-08, ADR-31)
  const rootRef = useRef<HTMLDivElement>(null)
  useKeepEarlyTyping(rootRef, { 'customers-search': search })

  const who = picked?.id ?? ''
  const urlQuery = searchParams.get('q') ?? ''
  const urlWho = searchParams.get('who') ?? ''
  const leaving = useRef(false)
  useEffect(() => {
    if (query === urlQuery && who === urlWho) return
    const timer = setTimeout(() => {
      // A late URL change while a customer page is opening would cancel that navigation.
      // From the address as it is now: "add customer" may have opened its form since
      if (!leaving.current) replaceUrl(liveUrlWith({ q: query, who }))
    }, URL_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query, urlQuery, who, urlWho])

  /** Phones: a customer is opened. Write the search now (it is there on the way back) and nothing after */
  function openCustomer(e: MouseEvent<HTMLAnchorElement>) {
    // Ctrl/⌘-click opens another tab and this page stays
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (query !== urlQuery) window.history.replaceState(null, '', urlWith({ q: query }))
    leaving.current = true
    setOpenedFromList(true)
  }

  // Back on the list: a customer page opened from now on knows where it came from
  useEffect(() => setOpenedFromList(false), [])

  const results = useMemo(() => (customers ? searchCustomers(customers, query) : []), [customers, query])
  const searching = query.trim() !== ''
  // The one picked was given another name or number, and the search does not find them any more:
  // everybody again, rather than somebody else in their place
  if (searching && customers?.some((c) => c.id === who) && !results.some((r) => r.customer.id === who)) setQuery('')
  const shown = results.find((r) => r.customer.id === who) ?? results[0] ?? null
  const shownId = shown?.customer.id ?? null

  // The one picked is in sight: just added, or named by the address
  const known = shownId !== null && shownId === who
  useEffect(() => {
    if (beside && known) nameOf(who)?.scrollIntoView({ block: 'nearest' })
  }, [beside, known, who])

  // A deleted customer takes the button along that the keyboard was on: on with the next one
  const deleted = useRef(false)
  useEffect(() => {
    if (!deleted.current) return
    deleted.current = false
    if (shownId) nameOf(shownId)?.focus({ preventScroll: true })
  }, [shownId])

  const add = () => form.open('1', { q: query })
  const editKey = `customer:${shownId}`
  const openEdit = (field: string | null) => {
    setFocusField(field)
    if (shownId) setPicked({ id: shownId })
    edit.open(editKey, { q: query, who: shownId })
  }

  return (
    <CustomersFrame
      rootRef={rootRef}
      search={<SearchField id="customers-search" label="ค้นหาชื่อ เบอร์ หรือทะเบียน" placeholder="ชื่อ เบอร์ หรือทะเบียน" value={query} onChange={search} />}
      count={result === null ? <CountSkeleton /> : result.ok && <p aria-live="polite">{searching ? `พบ ${results.length} ราย` : `ทั้งหมด ${result.data.length} ราย`}</p>}
      action={
        <Button variant="cream" leadingIcon="plus" onClick={add}>
          เพิ่มลูกค้า
        </Button>
      }
      after={
        <>
          <CustomerForm
            open={form.value !== null && customers !== null}
            customer={null}
            // What is in the box, not the URL: the URL follows the typing a moment later
            start={form.value === 'search' ? { query } : undefined}
            customers={customers ?? []}
            userId={userId || null}
            onClose={form.close}
            onReload={() => void reload()}
            onSaved={(saved) => {
              if (beside) {
                // Beside the names, among all of them: a search may not find the new one. The form
                // stays until the list has them, so nobody else stands there meanwhile
                void reload().then(() => {
                  setQuery('')
                  setPicked({ id: saved.id })
                  form.close()
                })
                return
              }
              // The new customer's page takes the place of the dialog's history entry, so
              // back returns to the list (when the dialog was opened here)
              setOpenedFromList(form.openedByUs())
              router.replace(`/customers/${saved.id}`)
            }}
          />
          <CustomerForm
            open={shown !== null && edit.value === editKey}
            customer={shown?.customer ?? null}
            customers={customers ?? []}
            userId={null}
            focusField={focusField}
            onClose={edit.close}
            onReload={() => void reload()}
            onSaved={() => {
              edit.close()
              void reload()
            }}
          />
        </>
      }
    >
      {result === null ? (
        <CustomersSkeleton />
      ) : !result.ok ? (
        <ErrorState title="โหลดรายชื่อลูกค้าไม่สำเร็จ" message={toUserMessage(result.error)} onRetry={() => void reload()} className={ALONE} />
      ) : result.data.length === 0 && !searching ? (
        <EmptyState
          title="ยังไม่มีลูกค้า"
          action={
            <Button leadingIcon="plus" onClick={add}>
              เพิ่มลูกค้า
            </Button>
          }
          className={ALONE}
        >
          เก็บชื่อ เบอร์โทร และทะเบียนรถ เพื่อค้นหาและโทรหาได้ทันที
        </EmptyState>
      ) : shown === null ? (
        <EmptyState
          title={`ไม่พบ “${query.trim()}”`}
          action={
            // The words searched for go into the box they fit: name, number or plate (AC-02-5)
            <Button leadingIcon="plus" onClick={() => form.open('search', { q: query })}>
              เพิ่มเป็นลูกค้าใหม่
            </Button>
          }
          className={ALONE}
        >
          ลองพิมพ์บางส่วนของชื่อ เบอร์ หรือทะเบียน
        </EmptyState>
      ) : (
        <CustomerColumns
          names={
            <CustomerList
              results={results}
              beside={beside}
              shown={shownId}
              onOpen={openCustomer}
              onPick={(id, how) => {
                setPicked({ id, enter: how === 'enter' ? performance.now() : undefined })
                // At once after a tap; the arrow keys may run through many
                if (how !== 'arrow') replaceUrl(liveUrlWith({ q: query, who: id }))
              }}
            />
          }
          card={
            <Beside room={beside}>
              <CustomerCard
                key={shownId}
                customer={shown.customer}
                match={shown.match}
                visible={beside}
                focus={picked?.enter}
                onEdit={() => openEdit(null)}
                onAddPhone={() => openEdit(fieldId.phone(0))}
                onDeleted={() => {
                  deleted.current = true
                  setPicked(null)
                  drop(shown.customer.id)
                }}
                onLeave={() => nameOf(shown.customer.id)?.focus()}
              />
            </Beside>
          }
        />
      )}
    </CustomersFrame>
  )
}

/**
 * The server does not know how wide the screen is, so it sends the card along. On phones it is gone
 * before React has worked on it: that is what the boundary is for.
 */
function Beside({ room, children }: { room: boolean; children: ReactNode }) {
  const hydrated = useHydrated()
  return (room || !hydrated) && <Suspense>{children}</Suspense>
}
