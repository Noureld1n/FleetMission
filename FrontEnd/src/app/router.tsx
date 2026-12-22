import { lazy, Suspense } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router'
import { AppShell } from '@/app/AppShell'
import { RequireAuth } from '@/app/RouteGuards'
import { LoginPage } from '@/features/auth/components/LoginPage'
import { AlertListPage } from '@/features/alerts/components/AlertListPage'
import { DashboardListPage } from '@/features/dashboards/components/DashboardListPage'
import { DistrictsPage } from '@/features/fleet/components/DistrictsPage'
import { VehicleListPage } from '@/features/fleet/components/VehicleListPage'
import { RealtimeSession } from '@/features/realtime/RealtimeSession'
import { PageSkeleton } from '@/shared/ui/Feedback'

const MapRoute = lazy(() => import('@/features/map/MapRoute'))
const VehicleDetailRoute = lazy(() => import('@/features/fleet/VehicleDetailRoute'))
const DashboardDetailPage = lazy(() =>
  import('@/features/dashboards/components/DashboardDetailPage').then((module) => ({
    default: module.DashboardDetailPage,
  })),
)

function NotFoundPage() {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div>
        <h1 className="text-[2rem] leading-[1.12] font-semibold tracking-[-0.025em]">
          There is no page here
        </h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          The address may be mistyped, or the page has moved.
        </p>
        <Link
          to="/dashboards"
          className="mt-4 inline-block text-[15px] underline underline-offset-4"
        >
          Go to the overview
        </Link>
      </div>
    </main>
  )
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<RealtimeSession />}>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/dashboards" replace />} />
            <Route path="dashboards" element={<DashboardListPage />} />
            <Route
              path="dashboards/:id"
              element={
                <Suspense fallback={<PageSkeleton rows={2} />}>
                  <DashboardDetailPage />
                </Suspense>
              }
            />
            <Route
              path="map"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <MapRoute />
                </Suspense>
              }
            />
            <Route path="vehicles" element={<VehicleListPage />} />
            <Route path="districts" element={<DistrictsPage />} />
            <Route
              path="vehicles/:id"
              element={
                <Suspense fallback={<PageSkeleton rows={2} />}>
                  <VehicleDetailRoute />
                </Suspense>
              }
            />
            <Route path="alerts" element={<AlertListPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
