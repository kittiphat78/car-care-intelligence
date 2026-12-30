'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { RoofBar, ThinAwning } from '@/components/shop/Awning'
import { RoadEdge } from '@/components/shop/Street'
import { AppLink } from '@/components/ui/AppLink'
import { Button, buttonClassName } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton'
import { EmptyState, ErrorState } from '@/components/patterns/EmptyState'
import { EditRecordSheet } from '@/features/records/components/EditRecordSheet'
import { useEditParam } from '@/features/records/useEditParam'
import { cn } from '@/lib/cn'
import { toUserMessage } from '@/lib/errors'
import { useUrlDialog } from '@/lib/url-state'
import { useCustomerDirectory } from '../hooks'
import { sortedVehicles } from '../logic'
import { setOpenedFromList, wasOpenedFromList } from '../memory'
import { fieldId } from '../schema'
import type { Customer } from '../types'
import { useCustomerHistory } from '../useCustomerHistory'
import { CustomerForm } from './CustomerForm'
import { CustomerCars, CustomerFoot, CustomerNumbers, CustomerVisits } from './CustomerParts'
import { ALONE } from './CustomersFrame'

// docs/features/customer-directory.md §6.3 — /customers/<id>?edit=customer:<id>
// The id is a uuid, so no name or phone number appears in the URL or in server logs.
//
// One customer drawn as the shop: the name and the numbers on the green wall, their cars in the
// yard under the awning, and below it how often they came. Phones open it from the list. From
// 700px the list shows the customer beside the names, so this page is only reached by its own
// address (a second tab, a turned phone): there the wall and the yard are one card, the rest another.

export function CustomerDetailScreen({ id }: { id: string }) {
  const router = useRouter()
  const { result, customers, fresh, reload } = useCustomerDirectory()
  const edit = useUrlDialog('edit')
  const [focusField, setFocusField] = useState<string | null>(null)
  // Read once: whether the back arrow can simply go back to the list with its search
  const [fromList] = useState(wasOpenedFromList)
  useEffect(() => () => setOpenedFromList(false), [])

  const customer = customers?.find((c) => c.id === id) ?? null
  const editKey = `customer:${id}`

  function backToList() {
    if (fromList) router.back()
    else router.replace('/customers')
  }

  /** `field`: where the cursor goes, e.g. the (empty) box of the number */
  const openEdit = (field: string | null) => {
    setFocusField(field)
    edit.open(editKey)
  }

  let body: ReactNode
  if (customer) {
    body = <CustomerPage customer={customer} onAddPhone={() => openEdit(fieldId.phone(0))} onDeleted={backToList} />
  } else if (result === null || !fresh) {
    body = <CustomerPageSkeleton />
  } else {
    body = (
      <>
        <ThinAwning className="md:hidden" />
        {result.ok ? (
          <EmptyState
            title="ไม่พบลูกค้านี้"
            action={
              <AppLink href="/customers" className={buttonClassName({ variant: 'secondary' })}>
                กลับรายชื่อลูกค้า
              </AppLink>
            }
            className={ALONE}
          >
            อาจถูกลบไปแล้ว
          </EmptyState>
        ) : (
          <ErrorState title="โหลดข้อมูลลูกค้าไม่สำเร็จ" message={toUserMessage(result.error)} onRetry={() => void reload()} className={ALONE} />
        )}
      </>
    )
  }

  // The page is called by the customer's name, which stands under this line
  const Title = customer ? 'p' : 'h1'
  return (
    <div data-fill="" className="flex min-w-0 flex-col">
      <div className="on-wall iron flex min-h-14 flex-wrap items-center gap-x-3 px-(--page-gutter) pt-1 md:min-h-15 md:bg-shop-roof md:bg-none md:pt-0 pc-short:min-h-13">
        <AppLink
          href="/customers"
          onClick={(e) => {
            if (!fromList) return
            e.preventDefault()
            router.back()
          }}
          aria-label="กลับรายชื่อลูกค้า"
          className="press focus-ring -ml-[16px] grid size-12 shrink-0 place-items-center rounded-md text-on-wall hover:bg-wall-deep"
        >
          <Icon name="chevron-left" size="lg" />
        </AppLink>
        <Title className="mr-auto -ml-3 text-subheading text-on-wall md:text-heading">ลูกค้า</Title>
        {customer && (
          <Button variant="cream" leadingIcon="pencil" onClick={() => openEdit(null)}>
            แก้ไข
          </Button>
        )}
      </div>
      <RoofBar className="max-md:hidden" />
      <div className="relative flex flex-1 flex-col md:-mt-2.5 md:px-(--page-gutter) md:pt-6.5 md:pb-6">
        {/* The shade of the roof */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-6.5 bg-under max-md:hidden" />
        {body}
      </div>
      <CustomerForm
        open={edit.value === editKey && !!customer}
        customer={customer}
        customers={customers ?? []}
        userId={null}
        onClose={edit.close}
        onReload={() => void reload()}
        focusField={focusField}
        onSaved={() => {
          edit.close()
          void reload()
        }}
      />
    </div>
  )
}

// ── One band under the other on phones and tablets, two cards side by side from 1000px ───────
const CARDS = 'relative flex flex-1 flex-col md:flex-none md:gap-4 lg:mx-auto lg:grid lg:w-full lg:max-w-5xl lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start'
const SHOP = 'md:overflow-hidden md:rounded-xl md:shadow-elevation-1'
const WALL = 'on-wall iron px-(--page-gutter) pt-1 pb-4 md:px-5 md:pt-5'
const FLOOR = 'bg-floor px-(--page-gutter) pb-4 text-on-floor-2 md:bg-road md:px-5'
const PAPER = 'md:rounded-xl md:bg-surface md:shadow-elevation-1'

/** The edge of the shop, between the wall and the cars */
const Edge = () => (
  <>
    <ThinAwning className="md:hidden" />
    <RoadEdge className="max-md:hidden" />
  </>
)

function CustomerPage({ customer, onAddPhone, onDeleted }: { customer: Customer; onAddPhone: () => void; onDeleted: () => void }) {
  const { history, reload } = useCustomerHistory(customer.id, customer.updated_at ?? '')
  const edit = useEditParam({ income: history?.ok ? history.data.recent.map((r) => r.record) : [], ready: history !== null })
  return (
    <div className={CARDS}>
      <div className={SHOP}>
        <div className={WALL}>
          <h1 className="text-title wrap-anywhere text-on-wall">{customer.name}</h1>
          <CustomerNumbers customer={customer} wall onAdd={onAddPhone} className="mt-2" />
        </div>
        <Edge />
        <CustomerCars cars={sortedVehicles(customer)} bays className={FLOOR} />
      </div>
      <div className={PAPER}>
        <CustomerVisits
          customer={customer}
          history={history}
          page
          onRetry={() => void reload()}
          onOpen={(r) => edit.open('income', r.id)}
          className="px-(--page-gutter) pt-6 pb-3 md:px-5 md:pt-4"
        />
        <CustomerFoot customer={customer} onDeleted={onDeleted} />
      </div>
      <EditRecordSheet target={edit.target} onClose={edit.close} onChanged={() => void reload()} />
    </div>
  )
}

const LINE = 'my-[0.1lh] h-[0.8lh]'

/** Line for line the size of what comes, for a customer with one number and a few cars */
function CustomerPageSkeleton() {
  return (
    <SkeletonGroup label="กำลังโหลดข้อมูลลูกค้า" className={CARDS}>
      <div className={SHOP}>
        <div className={WALL}>
          <div className="text-title">
            <Skeleton className={cn(LINE, 'w-44')} />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <div className="mr-auto text-body-lg">
              <Skeleton className={cn(LINE, 'w-30')} />
            </div>
            <Skeleton className="h-12 w-20 rounded-md mouse:h-11" />
            <Skeleton className="size-12 rounded-md" />
          </div>
        </div>
        <Edge />
        <div className={cn(FLOOR, 'h-46')} />
      </div>
      <div className={cn(PAPER, 'px-(--page-gutter) pt-6 pb-3 md:px-5 md:pt-4')}>
        <div className="pb-2 text-heading md:text-subheading">
          <Skeleton className={cn(LINE, 'w-52')} />
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex min-h-12 items-center justify-between border-t border-border md:min-h-10">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  )
}
