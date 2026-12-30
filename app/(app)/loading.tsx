import { Skeleton } from '@/components/ui/Skeleton'
import { CustomersCard } from '@/features/dashboard/components/CustomersCard'
import { HomeFrame } from '@/features/dashboard/components/HomeFrame'
import { MoneyCard } from '@/features/dashboard/components/MoneyCard'
import { NetSign } from '@/features/dashboard/components/NetSign'
import { OweSign, OweStrip } from '@/features/dashboard/components/Owed'
import { TodayList } from '@/features/dashboard/components/TodayList'
import { YardToday } from '@/features/dashboard/components/YardToday'

// ภาพรวม before its figures: the same shop with its doors down. This page is made at build
// time, so it does not know the date and leaves a block in its place.
export default function DashboardLoading() {
  return (
    <div data-route-loading="">
      <HomeFrame
        title={
          <>
            <span className="sr-only">ภาพรวม</span>
            <Skeleton className="h-5 w-32 md:[--sk:var(--color-sk-air)]" />
          </>
        }
        tools={
          <p role="status" className="pr-3 text-body text-on-wall-2 md:pr-0 md:text-text">
            กำลังโหลด
          </p>
        }
        doors="shut"
        net={<NetSign stats={null} />}
        oweSign={<OweSign debt={null} />}
        oweStrip={<OweStrip debt={null} />}
        yard={<YardToday cars={[]} records={null} loading />}
        list={<TodayList records={null} stats={null} />}
        money={<MoneyCard today="" stats={null} week={null} month={null} customersMonth={null} series={null} />}
        customers={<CustomersCard today="" items={null} />}
      />
    </div>
  )
}
