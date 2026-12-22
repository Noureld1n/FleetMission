import { lazy, Suspense } from 'react'
import { ChargeBoard } from '@/features/dashboards/components/ChargeBoard'
import { DashboardIndex } from '@/features/dashboards/components/DashboardIndex'
import { FleetHeadline } from '@/features/dashboards/components/FleetHeadline'
import { OpenAlerts } from '@/features/dashboards/components/OpenAlerts'

const NightMap = lazy(() => import('@/features/map/components/NightMap'))

export function DashboardListPage() {
  return (
    <>
      {/* The map runs to the window edges, so this band steps outside the page container. */}
      <div className="relative left-1/2 -mt-8 grid w-screen max-w-[100vw] -translate-x-1/2 border-b border-border lg:h-[min(40rem,calc(100svh-6rem))] lg:min-h-[34rem] lg:grid-cols-[25rem_minmax(0,1fr)]">
        <div className="contents lg:flex lg:flex-col lg:gap-9 lg:overflow-y-auto lg:border-r lg:border-border lg:px-8 lg:py-8">
          <div className="px-4 py-7 sm:px-8 lg:p-0">
            <FleetHeadline />
          </div>
          <div className="order-last px-4 py-8 sm:px-8 lg:order-none lg:p-0">
            <OpenAlerts />
          </div>
        </div>
        <div className="h-80 sm:h-96 lg:h-full">
          <Suspense fallback={<div className="h-full bg-card" aria-label="Loading map" />}>
            <NightMap />
          </Suspense>
        </div>
      </div>
      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16">
        <ChargeBoard />
        <DashboardIndex />
      </div>
    </>
  )
}
