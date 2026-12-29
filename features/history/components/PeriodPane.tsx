import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { formatBaht } from '@/components/ui/CountUp'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { bangkokToday } from '@/lib/time/bangkok'
import { dayName, type CustomerShare } from '@/features/dashboard/logic'
import { CustomerShares } from '@/features/dashboard/components/CustomerShares'
import { amountsByMonth, calendarDays, heatOf, MONTHS_TH, periodLabel, type DayGroup, type HistoryFilters, type PeriodView } from '../logic'
import { SIDE_CARD } from './HistoryFrame'

// The month at a glance: a calendar with what each day brought in, or whose cars it came from.
// Above the list on phones, where it can be folded away; the card beside the list from 700px,
// where a whole year shows its months instead of a calendar.

type Day = Pick<DayGroup<unknown>, 'day' | 'total'>

export interface PeriodPaneProps {
  filters: Pick<HistoryFilters, 'year' | 'month' | 'tab' | 'day'>
  view: PeriodView
  onView: (view: PeriodView) => void
  /** The days of the period that have rows, with their amounts; null while loading */
  days: readonly Day[] | null
  /** Whose cars the income of the whole period came from; null while loading */
  customers: readonly CustomerShare[] | null
  /** Phones leave it out: while searching, and when the period has nothing to show */
  quiet: boolean
  onDay: (day: string) => void
  onMonth: (month: number) => void
  /** The chosen row, in place of all this (from 700px) */
  detail?: ReactNode
}

/** Folded on this phone until the app is closed, or unfolded again */
let foldedBefore = false

export function PeriodPane({ filters, view, onView, days, customers, quiet, onDay, onMonth, detail }: PeriodPaneProps) {
  const id = useId()
  const [folded, setFolded] = useState(() => foldedBefore)
  useEffect(() => {
    foldedBefore = folded
  }, [folded])
  const income = filters.tab === 'income'
  const wholeYear = filters.month === 0
  const name = wholeYear ? periodLabel(filters) : MONTHS_TH[filters.month - 1]
  // A phone shows no months: the list of months is one tap away in the title bar
  const phoneOut = quiet || (wholeYear && !income)
  // The name of what can be folded, where there is nothing to choose between
  const months = wholeYear && (!income || view === 'cal')
  const phoneTitle = wholeYear ? 'รายรับตามลูกค้า' : income ? null : `ปฏิทิน${name}`

  const shares = customers?.length === 0 ? <p className="py-6 text-center text-body text-text-secondary">ไม่มีรายรับใน{wholeYear ? 'ปี' : 'เดือน'}นี้</p> : <CustomerShares label={wholeYear ? <YearLabel year={name} /> : 'รายรับตามลูกค้า'} rows={customers} className="mt-1 px-(--page-gutter) pb-4 md:mt-2 md:px-0 md:pb-0" />

  return (
    <>
      {detail && <div className={cn(SIDE_CARD, 'max-md:hidden')}>{detail}</div>}
      <section aria-label={periodLabel(filters)} className={cn(SIDE_CARD, phoneOut && 'max-md:hidden', detail ? 'md:hidden' : months && SHRINKS)}>
        <div className="flex shrink-0 flex-wrap items-center gap-x-1 px-(--page-gutter) md:min-h-8 md:justify-between md:px-0">
          <h2 className="text-subheading max-md:hidden">{name}</h2>
          {income && (
            <div role="group" aria-label={`มุมมองของ${wholeYear ? '' : 'เดือน'}${name}`} className={cn('-ml-2 flex gap-2 md:-my-2 md:-mr-2 md:ml-0', wholeYear && 'max-md:hidden')}>
              {(['cal', 'cust'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => {
                    setFolded(false)
                    onView(v)
                  }}
                  className={cn(
                    'focus-ring relative min-h-12 rounded-md px-2 text-body-lg transition-colors duration-150 [--focus-ring-offset:-4px] md:text-body',
                    view === v
                      ? cn('font-semibold text-text after:absolute after:inset-x-2 after:bottom-2 after:h-0.5 after:bg-primary', folded && 'max-md:font-normal max-md:text-text-secondary max-md:after:hidden')
                      : 'text-text-secondary hover:text-text',
                  )}
                >
                  {v === 'cust' ? 'ลูกค้า' : wholeYear ? 'เดือน' : 'ปฏิทิน'}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            aria-expanded={!folded}
            aria-controls={id}
            onClick={() => setFolded(!folded)}
            className={cn('focus-ring flex min-h-12 items-center gap-1 rounded-md text-body text-text-secondary [--focus-ring-offset:-4px] md:hidden', phoneTitle ? 'flex-1' : '-mr-2 ml-auto px-2')}
          >
            {phoneTitle && <span className="mr-auto text-subheading text-text">{phoneTitle}</span>} {folded ? 'แสดง' : 'พับเก็บ'}
            <Icon name="chevron-down" className={cn('transition-transform duration-150', !folded && 'rotate-180')} />
          </button>
        </div>
        <div id={id} className={cn(folded && 'max-md:hidden', months && SHRINKS)}>
          {!wholeYear ? (
            income && view === 'cust' ? shares : <Calendar key={filters.month} filters={filters} days={days} onDay={onDay} />
          ) : (
            <>
              {months && <Months year={filters.year} days={days} onMonth={onMonth} />}
              {income && <div className={cn(view === 'cal' && 'md:hidden')}>{shares}</div>}
            </>
          )}
        </div>
      </section>
    </>
  )
}

/** On phones the line over the names says the year; from 700px the card already does */
function YearLabel({ year }: { year: string }) {
  return (
    <>
      <span className="md:hidden">{year}</span>
      <span className="max-md:hidden">รายรับตามลูกค้า</span>
    </>
  )
}

const HEAT = { 1: 'bg-heat-1', 2: 'bg-heat-2', 3: 'bg-heat-3' } as const
const WEEK = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.']

/** Every day with its amount written in it: the shade only makes the good days easy to find */
function Calendar({ filters, days, onDay }: { filters: PeriodPaneProps['filters']; days: readonly Day[] | null; onDay: (day: string) => void }) {
  const today = bangkokToday()
  const grid = useRef<HTMLDivElement>(null)
  const amounts = new Map(days?.map((d) => [d.day, d.total]))
  const { blanks, days: shown } = calendarDays(filters.year, filters.month, today, amounts.keys())
  const best = Math.max(1, ...amounts.values())
  // One stop for the Tab key: the chosen day, else today, else the last day with rows
  const open = shown.filter((d) => amounts.has(d))
  const [at, setAt] = useState('')
  const stop = [at, filters.day, today].find((d) => amounts.has(d)) ?? open.at(-1)

  function onKeyDown(e: KeyboardEvent, day: string) {
    const i = open.indexOf(day)
    const week = (step: 1 | -1) => (step > 0 ? open.find((d) => shown.indexOf(d) >= shown.indexOf(day) + 7) : open.findLast((d) => shown.indexOf(d) <= shown.indexOf(day) - 7))
    const next = { ArrowRight: open[i + 1], ArrowLeft: open[i - 1], ArrowDown: week(1), ArrowUp: week(-1), Home: open[0], End: open.at(-1) }[e.key]
    if (!next) return
    e.preventDefault()
    setAt(next)
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus()
  }

  return (
    <div ref={grid} role="group" aria-label="ปฏิทินรายวัน" aria-busy={!days || undefined} className="grid grid-cols-7 gap-0.5 px-4 pb-4 md:px-0 md:pt-2 md:pb-0">
      {WEEK.map((d) => (
        <span key={d} aria-hidden="true" className="text-center text-caption text-text-secondary">
          {d}
        </span>
      ))}
      {Array.from({ length: blanks }, (_, i) => (
        <span key={i} />
      ))}
      {shown.map((day) => {
        const amount = amounts.get(day)
        const chosen = day === filters.day
        const number = <span className={cn('text-body leading-5 font-medium', day === today && 'font-bold! underline decoration-2 underline-offset-3')}>{Number(day.slice(8))}</span>
        // Read aloud as "พฤ. 24 ธ.ค. ฿5,540": the day and the amount on screen, and the words around them
        const [weekday, , ...rest] = dayName(day).split(' ')
        if (amount === undefined)
          return (
            <span key={day} aria-current={day === today ? 'date' : undefined} className={cn(DAY, 'text-text-tertiary')}>
              {number}
            </span>
          )
        return (
          <button
            key={day}
            type="button"
            data-day={day}
            aria-pressed={chosen}
            aria-current={day === today ? 'date' : undefined}
            tabIndex={day === stop ? 0 : -1}
            onClick={() => onDay(chosen ? '' : day)}
            onKeyDown={(e) => onKeyDown(e, day)}
            className={cn(DAY, 'focus-ring transition-colors duration-150', chosen ? 'bg-primary text-on-primary' : cn(HEAT[heatOf(amount, best)], 'text-text hover:bg-primary-subtle'))}
          >
            <span className="sr-only">{weekday}</span> {number} <span className="sr-only">{rest.join(' ')} ฿</span>
            <span className={cn('text-caption leading-4', !chosen && heatOf(amount, best) < 3 && 'text-text-secondary')}>{amount.toLocaleString('en-US')}</span>
          </button>
        )
      })}
    </div>
  )
}

/** With a mouse the twelve months get a little closer together, so that a notebook shows them all */
const SHRINKS = 'mouse:flex mouse:min-h-0 mouse:flex-col'

const DAY = 'relative grid min-h-12 content-center justify-items-center rounded-md whitespace-nowrap md:min-h-13 pc-short:min-h-12'

/** A whole year, from 700px: what each month brought in or cost. A tap opens that month */
function Months({ year, days, onMonth }: { year: number; days: readonly Day[] | null; onMonth: (month: number) => void }) {
  const amounts = amountsByMonth(days ?? [])
  const best = Math.max(1, ...amounts)
  const today = bangkokToday()
  // This year ends with this month, unless something is dated later
  const last = year < Number(today.slice(0, 4)) ? 12 : Math.max(Number(today.slice(5, 7)), amounts.findLastIndex((n) => n > 0) + 1)
  return (
    <ul aria-label={`ยอดรายเดือนปี ${year + 543}`} aria-busy={!days || undefined} className={cn('mt-2 divide-y divide-border max-md:hidden', SHRINKS)}>
      {amounts.slice(0, last).map((amount, i) => (
        <li key={i} className="grid mouse:min-h-7.5 mouse:shrink mouse:basis-9">
          <button
            type="button"
            onClick={() => onMonth(i + 1)}
            className="focus-ring grid min-h-12 w-full grid-cols-[5.5rem_minmax(0,1fr)_4.75rem] items-center gap-3 text-left text-body transition-colors duration-150 [--focus-ring-offset:-3px] hover:bg-surface-2 mouse:min-h-0"
          >
            <span>{MONTHS_TH[i]}</span>{' '}
            <span aria-hidden="true" className="h-2 rounded-[2px] bg-track">
              {amount > 0 && <span style={{ width: `${Math.max(1, (amount / best) * 100)}%` }} className="block h-full rounded-[2px] bg-primary" />}
            </span>{' '}
            <span className="text-right font-semibold">{days ? formatBaht(amount) : ''}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
