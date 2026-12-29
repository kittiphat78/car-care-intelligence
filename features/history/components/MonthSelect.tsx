import { Icon } from '@/components/ui/Icon'
import { MONTHS_TH, type HistoryFilters } from '../logic'

type Period = Pick<HistoryFilters, 'year' | 'month'>

/** Which month, or a whole year: one list, newest first, on the green wall */
export function MonthSelect({ value, choices, onChange }: { value: Period; choices: ReadonlyArray<{ year: number; months: readonly number[] }>; onChange: (period: Period) => void }) {
  return (
    <span className="relative block">
      <select
        id="history-month"
        aria-label="เดือน"
        value={`${value.year}-${value.month}`}
        onChange={(e) => {
          const [year, month] = e.target.value.split('-').map(Number)
          onChange({ year, month })
        }}
        className="focus-ring min-h-12 max-w-full appearance-none rounded-md bg-wall-deep pr-9 pl-3 text-body font-semibold text-on-wall md:bg-shop-field mouse:min-h-11"
      >
        {choices.map(({ year, months }) => (
          <optgroup key={year} label={`ปี ${year + 543}`} className="bg-surface text-text">
            {months.map((m) => (
              <option key={m} value={`${year}-${m}`} className="bg-surface text-text">
                {MONTHS_TH[m - 1]} {year + 543}
              </option>
            ))}
            <option value={`${year}-0`} className="bg-surface text-text">
              ทั้งปี {year + 543}
            </option>
          </optgroup>
        ))}
      </select>
      <Icon name="chevron-down" className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-on-wall-2" />
    </span>
  )
}
