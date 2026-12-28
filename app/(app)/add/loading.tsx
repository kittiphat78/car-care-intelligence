import { RouteLoading, SkeletonCard, SkeletonField } from '@/components/patterns/RouteLoading'

export default function AddLoading() {
  return (
    <RouteLoading title="บันทึก" label="กำลังเปิดหน้าบันทึก">
      <SkeletonField />
      <SkeletonCard className="h-72" />
    </RouteLoading>
  )
}
