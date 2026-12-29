import { Button } from '@/components/ui/Button'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { TextInput } from '@/components/ui/TextInput'
import { FormField, describedBy } from '@/components/patterns/FormField'
import { SearchField, thaiDate } from '@/components/patterns/fields'
import { cn } from '@/lib/cn'
import { useMediaQuery } from '@/lib/use-media-query'
import { dateRangeError, periodDays, type HistoryFilters } from '../logic'

// Search, filters and the export of ประวัติ: under the awning on phones, in the title bar from
// 700px, where the buttons take its colours

const ON_BAND = 'md:border-transparent! md:bg-shop-field! md:text-on-wall!'

export function SearchTools({
  income,
  query,
  onQuery,
  count,
  open,
  onToggle,
  panelId,
  onExport,
}: {
  income: boolean
  query: string
  onQuery: (q: string) => void
  /** Filters in use, the search not counted */
  count: number
  open: boolean
  onToggle: () => void
  panelId: string
  onExport: () => void
}) {
  // The longer example where there is room for it. Only the words change: nothing moves
  const roomy = useMediaQuery('(min-width: 62.5rem)')
  return (
    <>
      {/* With large text the buttons go below it instead of squeezing it */}
      <div className="min-w-[min(9rem,100%)] flex-1 lg:max-w-105">
        <SearchField
          id="history-search"
          label={income ? 'ค้นหาทะเบียน ลูกค้า หรือหมายเหตุ' : 'ค้นหารายการที่จ่ายหรือหมายเหตุ'}
          placeholder={income ? (roomy ? 'ทะเบียน ลูกค้า หรือหมายเหตุ' : 'ทะเบียนหรือลูกค้า') : roomy ? 'รายการหรือหมายเหตุ' : 'รายการที่จ่าย'}
          value={query}
          onChange={onQuery}
        />
      </div>
      <Button variant="secondary" leadingIcon="filter" aria-expanded={open} aria-controls={panelId} onClick={onToggle} className={cn(ON_BAND, 'shrink-0 max-lg:px-3! lg:ml-auto', count === 0 && 'max-[22rem]:gap-0! md:max-lg:gap-0!')}>
        <span className="max-[22rem]:sr-only md:max-lg:sr-only">ตัวกรอง</span>
        {count > 0 && ` (${count})`}
      </Button>
      <ExportButton onClick={onExport} className={cn(ON_BAND, 'shrink-0 max-md:hidden')} />
    </>
  )
}

/** Beside income or expenses on phones, at the end of the title bar from 700px */
export function ExportButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <Button variant="secondary" leadingIcon="download" onClick={onClick} className={className}>
      ส่งออก Excel
    </Button>
  )
}

export function FilterPanel({ id, filters, open, onChange }: { id: string; filters: HistoryFilters; open: boolean; onChange: (patch: Partial<HistoryFilters>) => void }) {
  // Only days of the period shown can be found; the end not before the start (QA DEF-10)
  const period = periodDays(filters)
  const rangeError = dateRangeError(filters.from, filters.to)
  return (
    <div
      id={id}
      className={cn(
        'grid-cols-2 items-start gap-x-3 gap-y-2 pb-1 max-md:order-first xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]',
        filters.tab === 'expense' && 'xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]!',
        open ? 'grid' : 'hidden',
      )}
    >
      {filters.tab === 'income' && (
        <div className="grid grid-cols-1 gap-1 max-xl:col-span-2">
          {/* Needed only where the three stand on one line; the choices speak for themselves */}
          <p aria-hidden="true" className="text-label text-text-secondary max-xl:hidden">
            งาน
          </p>
          <ChoiceGroup
            variant="segment"
            label="งาน"
            value={filters.job}
            onChange={(v) => onChange({ job: v ?? 'all' })}
            options={[
              { value: 'all', label: 'ทั้งหมด' },
              { value: 'wash', label: 'ล้างรถ' },
              { value: 'polish', label: 'ขัดสี' },
            ]}
          />
        </div>
      )}
      {/* The box shows the date the browser's way (often mm/dd/yyyy in ค.ศ.); the hint says it
          in Thai (QA DEF-07) */}
      <FormField id="history-from" label="ตั้งแต่วันที่" hint={filters.from ? thaiDate(filters.from) : undefined}>
        <TextInput
          id="history-from"
          type="date"
          min={period.first}
          max={filters.to && !rangeError ? filters.to : period.last}
          value={filters.from}
          onChange={(e) => onChange({ from: e.target.value })}
          aria-describedby={describedBy('history-from', { hint: filters.from })}
        />
      </FormField>
      <FormField id="history-to" label="ถึงวันที่" hint={filters.to ? thaiDate(filters.to) : undefined} error={rangeError}>
        <TextInput
          id="history-to"
          type="date"
          min={filters.from && !rangeError ? filters.from : period.first}
          max={period.last}
          value={filters.to}
          onChange={(e) => onChange({ to: e.target.value })}
          invalid={!!rangeError}
          aria-describedby={describedBy('history-to', { hint: filters.to, error: rangeError })}
        />
      </FormField>
    </div>
  )
}
