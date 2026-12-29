import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Record as AppRecord } from '@/types'
import type { EditTarget } from '../editor'

// The code of the sheet comes after the page (EditRecordSheet): what a tap does before it is here.

const code = vi.hoisted(() => ({ fails: false }))
vi.mock('../components/EditRecordDialog', () => {
  const Sheet = ({ target }: { target: EditTarget | null }) => (target ? <p>แผ่นแก้ไข {(target.row as AppRecord).plate}</p> : null)
  return {
    get EditRecordDialog() {
      if (code.fails) throw new TypeError('Failed to fetch dynamically imported module')
      return Sheet
    },
  }
})

const target: EditTarget = { kind: 'income', row: { id: '1', plate: 'กข 1', price: 200 } as AppRecord }

async function renderPage() {
  // Both fresh: the code that is here already is kept for the whole visit
  const [{ EditRecordSheet }, { ToastProvider }] = await Promise.all([import('../components/EditRecordSheet'), import('@/components/ui/Toast')])
  function Page() {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button onClick={() => setOpen(true)}>แถว</button>
        <EditRecordSheet target={open ? target : null} onClose={() => setOpen(false)} onChanged={() => {}} />
      </>
    )
  }
  render(
    <ToastProvider>
      <Page />
    </ToastProvider>,
  )
}
const tap = () => fireEvent.click(screen.getByRole('button', { name: 'แถว' }))

beforeEach(() => {
  vi.resetModules()
  code.fails = false
})

describe('EditRecordSheet', () => {
  it('opens for a tap that comes before its code', async () => {
    await renderPage()
    tap()
    expect(await screen.findByText('แผ่นแก้ไข กข 1')).toBeInTheDocument()
  })

  it('says so when its code cannot be fetched, and the next tap tries again', async () => {
    code.fails = true
    await renderPage()
    tap()
    expect(await screen.findByText('เปิดรายการไม่สำเร็จ ลองอีกครั้ง')).toBeInTheDocument()
    code.fails = false
    await act(async () => tap())
    expect(await screen.findByText('แผ่นแก้ไข กข 1')).toBeInTheDocument()
  })
})
