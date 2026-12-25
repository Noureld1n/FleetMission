import { lazy, Suspense } from 'react'
import { ChargeBoard } from '@/features/dashboards/components/ChargeBoard'
import { DashboardIndex } from '@/features/dashboards/components/DashboardIndex'
import { FleetHeadline } from '@/features/dashboards/components/FleetHeadline'
import { OpenAlerts } from '@/features/dashboards/components/OpenAlerts'
import { pageClass } from '@/shared/ui/field'

const NightMap = lazy(() => import('@/features/map/components/NightMap'))

export function DashboardListPage() {
  return (
    <>
      <FleetHeadline />
      {/* The map runs to the window edges, so this band steps outside the page padding. */}
      <div className="-mx-4 mt-6 grid border-y border-border sm:-mx-8 lg:mt-8 xl:h-[min(34rem,calc(100svh-14rem))] xl:min-h-[26rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="h-80 sm:h-96 xl:h-full">
          <Suspense fallback={<div className="h-full bg-card" aria-label="Loading map" />}>
            <NightMap />
          </Suspense>
        </div>
        <div className="border-t border-border px-4 py-6 sm:px-8 xl:overflow-y-auto xl:border-t-0 xl:border-l xl:px-6">
          <OpenAlerts />
        </div>
      </div>
      <div
        className={`mt-10 grid gap-12 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-16 ${pageClass}`}
      >
        <ChargeBoard />
        <DashboardIndex />
      </div>
    </>
  )
}
