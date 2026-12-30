import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/ui/Skeleton'
import { AddBody, AddHeader, EntryStrip, FormCard } from '@/features/records/components/add/AddFrame'

const Field = () => <SkeletonCard className="h-12 rounded-md" />

// The page itself with plain blocks where the form goes, so nothing moves when it arrives
export default function AddLoading() {
  return (
    <div data-route-loading="" data-fill="" className="flex min-w-0 flex-col">
      <AddHeader date={<div className="h-12" />} />
      <AddBody>
        <EntryStrip>
          <div className="pt-6.5 pb-13 md:pb-0">
            <Skeleton className="h-17 rounded-md md:h-16" />
          </div>
        </EntryStrip>
        <FormCard>
          <SkeletonGroup label="กำลังเปิดหน้าบันทึก" className="grid grid-cols-1 gap-3 px-(--page-gutter) pt-3 pb-4 md:px-5 md:pt-4">
            <Field />
            <SkeletonCard className="h-38 rounded-md md:h-23" />
            <Field />
            <Field />
          </SkeletonGroup>
        </FormCard>
      </AddBody>
    </div>
  )
}
