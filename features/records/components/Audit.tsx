import { bangkokToday, formatBangkok, toBangkokDay } from '@/lib/time/bangkok'
import { thaiTime } from '@/components/patterns/fields'
import { dayName } from '@/features/dashboard/logic'

const otherYear = (day: string) => day.slice(0, 4) !== bangkokToday().slice(0, 4)

/** "พฤ. 24 ธ.ค.", with the year when it is not this one */
export function dayOf(at: string): string {
  const day = toBangkokDay(at)
  return dayName(day, otherYear(day))
}

/** "พฤ. 24 ธ.ค. 14:02 น." */
export const momentOf = (at: string) => `${dayOf(at)} ${thaiTime(formatBangkok(at, { hour: '2-digit', minute: '2-digit', hour12: false }))}`

export interface AuditProps {
  row: {
    created_at: string
    created_by_email?: string | null
    updated_at?: string | null
    updated_by_email?: string | null
  }
}

/** Who saved it, and who changed it last */
export function Audit({ row }: AuditProps) {
  const line = (name: string, by: string | null | undefined, at: string) => (
    <p>
      {name} <span className="wrap-anywhere">{by || 'ไม่ทราบ'}</span> <span className="whitespace-nowrap">{momentOf(at)}</span>
    </p>
  )
  return (
    <div className="text-caption text-text-secondary">
      {line('เพิ่มโดย', row.created_by_email, row.created_at)}
      {row.updated_at && line('แก้ไขล่าสุด', row.updated_by_email, row.updated_at)}
    </div>
  )
}
