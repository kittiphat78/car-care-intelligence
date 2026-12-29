import { DebtsFrame, DebtsSkeleton, SortSkeleton } from '@/features/debts/components/DebtsFrame'
import { WallTotal } from '@/features/debts/components/WallTotal'

// The page itself with plain blocks where the customers go, so nothing moves when they arrive
export default function DebtsLoading() {
  return (
    <DebtsFrame loading total={<WallTotal totals={undefined} />} sort={<SortSkeleton />}>
      <DebtsSkeleton />
    </DebtsFrame>
  )
}
