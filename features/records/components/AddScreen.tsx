'use client'

import { useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { usePathname, useSearchParams } from 'next/navigation'
import { bangkokToday } from '@/lib/time/bangkok'
import { useKeepEarlyTyping } from '@/lib/use-early-typing'
import { useMediaQuery } from '@/lib/use-media-query'
import { replaceUrl } from '@/lib/url-state'
import { Tabs, tabId, tabPanelId } from '@/components/ui/Tabs'
import { useDayEntries } from '../day'
import { useEditParam } from '../useEditParam'
import { AddHeader } from './add/AddFrame'
import { DateLine } from './add/DateLine'
import { DayList } from './add/DayList'
import { ExpenseEditor, IncomeEditor } from './RecordEditor'

// /add?type=income|expense. The tab lives in the URL so a reload or the back button keeps it;
// each tab keeps its own draft, and both write to the same day.

type Kind = 'income' | 'expense'

/** The same width as Tailwind's `md`: from here the list of the day has room */
const WIDE = '(min-width: 43.75rem)'

// Only when a row of the list is opened: the form must be ready first
const EditRecordDialog = dynamic(() => import('./EditRecordDialog').then((m) => m.EditRecordDialog), { ssr: false })

export function AddScreen({ userId, email }: { userId: string; email: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const kind: Kind = searchParams.get('type') === 'expense' ? 'expense' : 'income'
  const today = bangkokToday()
  const [day, setDay] = useState(today)
  const wide = useMediaQuery(WIDE)
  const entries = useDayEntries(day, { withExpenses: wide })
  const edit = useEditParam({ income: entries.records ?? [], expenses: entries.expenses ?? [], ready: entries.records !== null || !!entries.error })
  const dateRef = useRef<HTMLDivElement>(null)
  useKeepEarlyTyping(dateRef, { 'add-date': (v) => v && setDay(v) })

  function switchTo(next: Kind) {
    const params = new URLSearchParams(searchParams.toString())
    params.set('type', next)
    // In the browser only: the other tab shows at once (lib/url-state.ts)
    replaceUrl(`${pathname}?${params.toString()}`)
  }

  const form = { userId, email, day, onDay: setDay, aside: <DayList kind={kind} day={day} today={today} entries={entries} wide={wide} onOpen={(k, row) => edit.open(k, row.id)} /> }

  return (
    <div data-fill="" className="flex min-w-0 flex-col">
      <AddHeader
        date={
          <div ref={dateRef}>
            <DateLine id="add-date" value={day} onChange={setDay} today={today} />
          </div>
        }
        tabs={
          <Tabs
            idBase="add"
            label="ประเภทรายการ"
            value={kind}
            onChange={switchTo}
            tabs={[
              { value: 'income', label: 'รายรับ' },
              { value: 'expense', label: 'รายจ่าย' },
            ]}
            className="min-w-37 md:min-w-48"
          />
        }
      />
      <section id={tabPanelId('add', kind)} role="tabpanel" aria-labelledby={tabId('add', kind)} className="flex flex-1 flex-col">
        {kind === 'income' ? <IncomeEditor key="income" {...form} cars={entries.records} nextNumber={entries.nextNumber} /> : <ExpenseEditor key="expense" {...form} />}
      </section>
      {edit.target && <EditRecordDialog target={edit.target} onClose={edit.close} onChanged={entries.reload} />}
    </div>
  )
}
