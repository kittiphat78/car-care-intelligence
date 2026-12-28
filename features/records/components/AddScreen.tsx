'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { replaceUrl } from '@/lib/url-state'
import { Tabs, tabId, tabPanelId } from '@/components/ui/Tabs'
import { PageBody, PageHeader } from '@/components/patterns/PageHeader'
import { ExpenseEditor, IncomeEditor, type EditorProps } from './RecordEditor'

// screen-specifications.md §4 — /add?type=income|expense. The tab lives in the URL so a
// reload or the nav's back button keeps it; each tab keeps its own draft.

type Kind = 'income' | 'expense'

export function AddScreen({ userId, email }: EditorProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const kind: Kind = searchParams.get('type') === 'expense' ? 'expense' : 'income'

  function switchTo(next: Kind) {
    const params = new URLSearchParams(searchParams.toString())
    params.set('type', next)
    // In the browser only: the other tab shows at once (lib/url-state.ts)
    replaceUrl(`${pathname}?${params.toString()}`)
  }

  return (
    <>
      <PageHeader title="บันทึกรายการ" />
      <PageBody className="grid grid-cols-1 gap-4">
        <Tabs
          idBase="add"
          label="ประเภทรายการ"
          value={kind}
          onChange={switchTo}
          tabs={[
            { value: 'income', label: 'รายรับ' },
            { value: 'expense', label: 'รายจ่าย' },
          ]}
        />
        {/* On PC the form sits on a card. Not on phones: the save bar there is pinned to the
            screen edges (negative page margins), which a padded card would break */}
        <section
          id={tabPanelId('add', kind)}
          role="tabpanel"
          aria-labelledby={tabId('add', kind)}
          className="lg:rounded-xl lg:bg-surface lg:p-(--card-padding) lg:shadow-elevation-1"
        >
          {kind === 'income' ? <IncomeEditor key="income" userId={userId} email={email} /> : <ExpenseEditor key="expense" userId={userId} email={email} />}
        </section>
      </PageBody>
    </>
  )
}
