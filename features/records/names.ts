import { DEFAULT_CUSTOMER_NAME } from '@/types'
import { nameKey } from '@/features/customers/logic'

// Customer names already on income records (QA DEF-02). Records keep a free-text name,
// so one customer typed two ways ("วาโย", "วาโยคาร์เซ็นเตอร์") counted as two. The
// name box now offers the names in use, and says when the one typed looks like another.

/** One row of customer_breakdown(): the trimmed name and how many jobs it has */
export interface NameCount {
  name: string
  jobs: number
}

/** Names worth offering, most used first; the unnamed general customer is left out */
export function namesByUse(rows: readonly NameCount[]): string[] {
  const jobs = new Map<string, number>()
  for (const { name, jobs: n } of rows) {
    const trimmed = name.trim()
    if (!trimmed || trimmed === DEFAULT_CUSTOMER_NAME) continue
    jobs.set(trimmed, (jobs.get(trimmed) ?? 0) + n)
  }
  return [...jobs.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th')).map(([name]) => name)
}

const SIMILAR_MIN = 3

/**
 * Names in use that look like the one typed: one holds the other (spaces and case aside),
 * at least SIMILAR_MIN letters. `known` is most used first; a name typed exactly as one in
 * use is only pointed to the names used more often than it, so the hint leads to the
 * main spelling and never back to the rare one.
 */
export function similarNames(typed: string, known: readonly string[], limit = 2): string[] {
  const key = nameKey(typed)
  if (key.length < SIMILAR_MIN) return []
  const exact = known.findIndex((n) => nameKey(n) === key)
  const candidates = exact >= 0 ? known.slice(0, exact) : known
  return candidates
    .filter((n) => {
      const other = nameKey(n)
      if (other === key) return false
      const [short, long] = other.length < key.length ? [other, key] : [key, other]
      return short.length >= SIMILAR_MIN && long.includes(short)
    })
    .slice(0, limit)
}
