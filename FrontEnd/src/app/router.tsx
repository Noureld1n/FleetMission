import { useEffect } from 'react'
import {
  createBrowserRouter,
  createRoutesFromElements,
  Link,
  Navigate,
  Route,
  RouterProvider,
} from 'react-router'
import { AppShell } from '@/app/AppShell'
import { RequireAuth } from '@/app/RouteGuards'
import { LoginPage } from '@/features/auth/components/LoginPage'
import { AlertListPage } from '@/features/alerts/components/AlertListPage'
import { DashboardListPage } from '@/features/dashboards/components/DashboardListPage'
import { DistrictsPage } from '@/features/fleet/components/DistrictsPage'
import { VehicleListPage } from '@/features/fleet/components/VehicleListPage'
import { RealtimeSession } from '@/features/realtime/RealtimeSession'

// Loaded by the router before it switches pages, so a page never opens on a loading state.
const loadMap = () =>
  import('@/features/map/MapRoute').then((module) => ({ Component: module.default }))
const loadVehicle = () =>
  import('@/features/fleet/VehicleDetailRoute').then((module) => ({ Component: module.default }))
const loadDashboard = () =>
  import('@/features/dashboards/components/DashboardDetailPage').then((module) => ({
    Component: module.DashboardDetailPage,
  }))

function LoadingPage() {
  return (
    <main className="grid min-h-svh place-items-center text-[15px] text-muted-foreground">
      Loading
    </main>
  )
}

function NotFoundPage() {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div>
        <h1 className="text-[1.75rem] leading-[1.15] font-medium tracking-[-0.015em]">
          There is no page here
        </h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          The address may be mistyped, or the page has moved.
        </p>
        <Link
          viewTransition
          to="/dashboards"
          className="mt-4 inline-block text-[15px] underline underline-offset-4"
        >
          Go to the overview
        </Link>
      </div>
    </main>
  )
}

// Registered with the router itself: under a nested <Routes>, links lose their page transitions.
const router = createBrowserRouter(
  createRoutesFromElements(
    <Route HydrateFallback={LoadingPage}>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<RealtimeSession />}>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/dashboards" replace />} />
            <Route path="dashboards" element={<DashboardListPage />} />
            <Route path="dashboards/:id" lazy={loadDashboard} />
            <Route path="map" lazy={loadMap} />
            <Route path="vehicles" element={<VehicleListPage />} />
            <Route path="districts" element={<DistrictsPage />} />
            <Route path="vehicles/:id" lazy={loadVehicle} />
            <Route path="alerts" element={<AlertListPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Route>,
  ),
)

export function AppRouter() {
  // Fetched early, so the first visit to each is as quick as the next ones.
  useEffect(() => {
    const timer = window.setTimeout(
      () => void Promise.allSettled([loadMap(), loadVehicle(), loadDashboard()]),
      1500,
    )
    return () => window.clearTimeout(timer)
  }, [])
  return <RouterProvider router={router} />
}
