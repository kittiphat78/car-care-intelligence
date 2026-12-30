import { AddSkeleton, CountSkeleton, CustomersFrame, CustomersSkeleton, SearchSkeleton } from '@/features/customers/components/CustomersFrame'

// The page itself with plain blocks where the customers go, so nothing moves when they arrive
export default function CustomersLoading() {
  return (
    <CustomersFrame loading search={<SearchSkeleton />} count={<CountSkeleton />} action={<AddSkeleton />}>
      <CustomersSkeleton />
    </CustomersFrame>
  )
}
