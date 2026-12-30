'use client'

import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { HIGH_PRICE } from '../editor'

const baht = (n: number) => `฿${n.toLocaleString('en-US')}`

export interface UnusualPrice {
  kind: 'zero' | 'high'
  price: number
}

/** Asked before a price that looks wrong is saved (QA DEF-05): ฿0, or a zero too many */
export function PriceQuestion({ ask, onFix, onSave }: { ask: UnusualPrice | null; /** Back to the price box */ onFix: () => void; onSave: () => void }) {
  const price = baht(ask?.price ?? 0)
  return (
    <Dialog
      open={ask !== null}
      onClose={onFix}
      variant="alert"
      title={`ยืนยันราคา ${price} ใช่ไหม`}
      description={ask?.kind === 'zero' ? 'ราคาเป็น ฿0 ถ้าเป็นงานฟรีกดบันทึกได้เลย' : `ราคานี้สูงกว่าปกติ (เกิน ${baht(HIGH_PRICE)}) ตรวจว่าไม่ได้พิมพ์เลขศูนย์เกิน`}
      footer={
        <>
          <Button variant="secondary" onClick={onSave}>
            บันทึก {price}
          </Button>
          <Button autoFocus onClick={onFix}>
            แก้ราคา
          </Button>
        </>
      }
    >
      {null}
    </Dialog>
  )
}
