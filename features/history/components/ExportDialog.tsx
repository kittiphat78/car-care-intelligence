'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import { toAppError, toUserMessage } from '@/lib/errors'
import { reportAppError } from '@/lib/observability'
import { Banner } from '@/components/ui/Banner'
import { Button } from '@/components/ui/Button'
import { ChoiceGroup, type ChoiceOption } from '@/components/ui/ChoiceGroup'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { FormField } from '@/components/patterns/FormField'
import { useOnline } from '@/components/patterns/StatusBar'
import type { Expense, Record as AppRecord } from '@/types'
import { loadExportRange } from '../api'
import { countInRange, exportDefaults, exportFileName, exportRangeError, shortMonth, type ExportMode, type MonthRef } from '../logic'
import { FilePicture } from './FilePicture'

// screen-specifications.md §10 · user-flows UF-EXP-01. The file is built only from
// complete data: if either side fails to load, no file is made (ER-07).

const MODES: ReadonlyArray<ChoiceOption<ExportMode>> = [
  // Two parts, each kept whole when a narrow phone needs two lines
  { value: 'bank', label: 'ฉบับธนาคาร', description: <><span className="inline-block">ใบสรุป 1 หน้า</span> <span className="inline-block">และรายการทุกคัน</span></>, picture: <FilePicture mode="bank" /> },
  { value: 'internal', label: 'ฉบับภายใน', description: 'เทียบรายเดือน ลูกค้า และยอดค้าง', picture: <FilePicture mode="internal" /> },
]

/** The line under the months says how many rows there are, or what is wrong with them */
const NOTE = 'export-note'

export interface ExportDialogProps {
  open: boolean
  onClose: () => void
  /** The period on screen (month 0 = the whole year): the box opens on it */
  period: MonthRef
  /** The months to choose from, newest first, year by year */
  choices: ReadonlyArray<{ year: number; months: readonly number[] }>
  /** The year already on screen, used to count rows without another download */
  loaded: { year: number; records: readonly AppRecord[]; expenses: readonly Expense[] } | null
}

export function ExportDialog(props: ExportDialogProps) {
  if (!props.open) return null
  return <ExportBody {...props} />
}

function ExportBody({ onClose, period, choices, loaded }: ExportDialogProps) {
  const toast = useToast()
  const online = useOnline()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [mode, setMode] = useState<ExportMode>('bank')
  const [from, setFrom] = useState<MonthRef>(() => exportDefaults(period, choices).from)
  const [to, setTo] = useState<MonthRef>(() => exportDefaults(period, choices).to)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<{ tone: 'info' | 'danger'; title: string; text?: string } | null>(null)

  // The code that writes the file is large: it comes while the choices are being made
  useEffect(() => {
    if (online) void import('@/lib/export').catch(() => {})
  }, [online])

  const rangeError = exportRangeError(from, to)
  const count = loaded ? countInRange(loaded.records, loaded.expenses, loaded.year, from, to) : null

  async function download() {
    setBusy(true)
    setProblem(null)
    const result = await loadExportRange(from.year, from.month, to.year, to.month)
    if (!result.ok) {
      reportAppError(result.error)
      setBusy(false)
      setProblem({ tone: 'danger', title: 'ส่งออกไม่สำเร็จ ลองอีกครั้ง', text: toUserMessage(result.error) })
      return
    }
    const { records, expenses } = result.data
    const total = records.length + expenses.length
    if (total === 0) {
      setBusy(false)
      setProblem({ tone: 'info', title: 'ไม่มีข้อมูลในช่วงที่เลือก' })
      return
    }
    try {
      const { exportToExcel } = await import('@/lib/export')
      await exportToExcel({ records, expenses }, { mode, from, to, fileName: exportFileName(mode, from, to) })
      toast.success(`ส่งออก ${total.toLocaleString('en-US')} รายการแล้ว`)
      onClose()
    } catch (e) {
      const error = toAppError(e)
      reportAppError(error)
      setProblem({ tone: 'danger', title: 'สร้างไฟล์ไม่สำเร็จ ลองอีกครั้ง', text: toUserMessage(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      variant="modal"
      onClose={busy ? () => {} : onClose}
      title="ส่งออก Excel"
      initialFocusRef={cancelRef}
      footer={
        <>
          <Button ref={cancelRef} variant="secondary" onClick={onClose} disabled={busy}>
            ยกเลิก
          </Button>
          <Button leadingIcon="download" onClick={download} disabled={!!rangeError || count === 0 || !online} isLoading={busy} loadingText="กำลังเตรียมไฟล์" className="max-[13rem]:flex-wrap">
            {online ? 'ดาวน์โหลด Excel' : 'รอเชื่อมต่อ'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3">
        <ChoiceGroup label="แบบไฟล์" variant="tile" columns={1} tick={false} value={mode} onChange={(v) => v && setMode(v)} options={MODES} />
        {/* The two months share a line; with large text each takes its own */}
        <div className="flex flex-wrap gap-3 *:flex-[1_1_7.5rem]">
          <MonthField id="export-from" label="ตั้งแต่" value={from} choices={choices} onChange={setFrom} />
          <MonthField id="export-to" label="ถึง" value={to} choices={choices} onChange={setTo} invalid={!!rangeError} />
        </div>
        <p id={NOTE} role="status" className={cn('flex min-h-6 items-start gap-1.5 text-body', rangeError ? 'font-semibold text-danger-text' : 'text-text-secondary')}>
          {rangeError ? (
            <>
              <Icon name="alert" size="sm" className="mt-1" />
              {rangeError}
            </>
          ) : count === 0 ? (
            'ไม่มีข้อมูลในช่วงที่เลือก'
          ) : (
            count !== null && `พบ ${count.toLocaleString('en-US')} รายการ`
          )}
        </p>
        {problem && (
          <Banner tone={problem.tone} title={problem.title}>
            {problem.text}
          </Banner>
        )}
      </div>
    </Dialog>
  )
}

/** One month of one year, from the same list as the month at the top of the page */
function MonthField({ id, label, value, choices, onChange, invalid = false }: { id: string; label: string; value: MonthRef; choices: ExportDialogProps['choices']; onChange: (month: MonthRef) => void; invalid?: boolean }) {
  return (
    <FormField id={id} label={label}>
      <span className="relative block">
        <select
          id={id}
          aria-describedby={NOTE}
          aria-invalid={invalid || undefined}
          value={`${value.year}-${value.month}`}
          onChange={(e) => {
            const [year, month] = e.target.value.split('-').map(Number)
            onChange({ year, month })
          }}
          className={cn('focus-ring min-h-12 w-full appearance-none rounded-md border bg-surface pr-9 pl-3 text-body-lg text-text', invalid ? 'border-danger-text inset-ring inset-ring-danger-text' : 'border-border-strong')}
        >
          {choices.map(({ year, months }) => (
            <optgroup key={year} label={`ปี ${year + 543}`}>
              {months.map((month) => (
                <option key={month} value={`${year}-${month}`}>
                  {shortMonth({ year, month })}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <Icon name="chevron-down" className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-text-secondary" />
      </span>
    </FormField>
  )
}
