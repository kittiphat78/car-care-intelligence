'use client'

import { memo, useId, useMemo, useState } from 'react'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { periodLabel, topCustomers, type CustomerBreakdownItem, type CustomerPeriodKey } from '../logic'
import { CustomerShares } from './CustomerShares'
import { PartError } from './PartError'

// Whose cars the income of the week, the month or the year came from

const PERIODS: ReadonlyArray<{ value: CustomerPeriodKey; label: string }> = [
  { value: 'week', label: 'สัปดาห์' },
  { value: 'month', label: 'เดือน' },
  { value: 'year', label: 'ปี' },
]

export interface CustomersCardProps {
  today: string
  /** null while loading */
  items: CustomerBreakdownItem[] | null
  error?: string
  onRetry?: () => void
  retrying?: boolean
}

export const CustomersCard = memo(function CustomersCard({ today, items, error, onRetry, retrying }: CustomersCardProps) {
  const id = useId()
  const [period, setPeriod] = useState<CustomerPeriodKey>('month')
  const rows = useMemo(() => (items ? topCustomers(items, period) : null), [items, period])
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-heading md:text-subheading">
        รายรับตามลูกค้า
      </h2>
      <ChoiceGroup variant="segment" label="ช่วงเวลา" value={period} onChange={(v) => v && setPeriod(v)} options={PERIODS} className="mt-2 md:mt-3" />
      {error ? (
        <PartError message={error} onRetry={onRetry} retrying={retrying} className="pt-4" />
      ) : rows?.length === 0 ? (
        <p className="py-6 text-center text-body text-text-secondary">ยังไม่มีรายรับในช่วงนี้</p>
      ) : (
        // While loading the day itself is not known yet
        <CustomerShares label={rows && periodLabel(period, today)} rows={rows} className="mt-3 md:mt-2" />
      )}
    </section>
  )
})
