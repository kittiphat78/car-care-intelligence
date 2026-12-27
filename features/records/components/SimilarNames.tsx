'use client'

import { Button } from '@/components/ui/Button'
import { similarNames } from '../names'

/**
 * Under the customer box: names in use that look like the one typed (QA DEF-02), so
 * "วาโย" is not saved as a second customer beside "วาโยคาร์เซ็นเตอร์". It only
 * suggests; the name typed is saved unless one is picked.
 */
export function SimilarNames({ value, known, onPick }: { value: string; known: readonly string[]; onPick: (name: string) => void }) {
  const similar = similarNames(value, known)
  return (
    // Always there (hidden while empty), so a screen reader announces what appears in it
    <div aria-live="polite" className="-mt-3 empty:hidden">
      {similar.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-surface-2 px-3 py-2">
          <span className="text-caption text-text-secondary">มีชื่อคล้ายกันในระบบ ใช่คนเดียวกันไหม</span>
          {similar.map((name) => (
            <Button key={name} variant="ghost" size="sm" onClick={() => onPick(name)} aria-label={`ใช้ชื่อ ${name}`}>
              ใช้ “{name}”
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
