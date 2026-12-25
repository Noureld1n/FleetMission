import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Bell, LayoutDashboard, LogOut, Map, MapPinned, Truck } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useRealtimeStore } from '@/features/realtime/store/realtimeStore'
import { useAlerts } from '@/features/alerts/hooks/useAlerts'
import { LayoutThumbnail } from '@/features/dashboards/components/LayoutThumbnail'
import { useDashboards } from '@/features/dashboards/hooks/useDashboards'
import { alertTitle } from '@/features/alerts/lib/alertText'
import { ConnectionBadge } from '@/shared/ui/Feedback'
import { useToast } from '@/shared/ui/useToast'

const navigation = [
  { to: '/dashboards', label: 'Overview', icon: LayoutDashboard },
  { to: '/map', label: 'Live map', icon: Map },
  { to: '/vehicles', label: 'Vehicles', icon: Truck },
  { to: '/districts', label: 'Districts', icon: MapPinned },
  { to: '/alerts', label: 'Alerts', icon: Bell },
]

function pageTitle(pathname: string) {
  if (pathname.startsWith('/map')) return 'Live map'
  if (pathname.startsWith('/vehicles')) return 'Vehicles'
  if (pathname.startsWith('/districts')) return 'Districts'
  if (pathname.startsWith('/alerts')) return 'Alerts'
  if (pathname.startsWith('/dashboards/')) return 'Dashboard'
  return 'Overview'
}

/** Slides to the next section on a page change. See-through, because it passes over the labels. */
function ActiveMark({ className }: { className: string }) {
  return (
    <span
      className={`pointer-events-none absolute bg-white/8 ${className}`}
      style={{ viewTransitionName: 'nav-active' }}
      aria-hidden="true"
    />
  )
}

export function AppShell() {
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const eventStatus = useRealtimeStore((state) => state.eventStatus)
  const mapStatus = useRealtimeStore((state) => state.mapStatus)
  const latestAlert = useRealtimeStore((state) => state.latestAlert)
  const openAlerts = useAlerts({ limit: 100, status: 'open' })
  const dashboards = useDashboards()
  const toast = useToast()
  const alertedRef = useRef(new Set<string>())
  const connectionStatus =
    eventStatus === 'stale' || mapStatus === 'stale'
      ? 'stale'
      : eventStatus === 'live' && mapStatus === 'live'
        ? 'live'
        : eventStatus === 'reconnecting' || mapStatus === 'reconnecting'
          ? 'reconnecting'
          : eventStatus === 'authenticating' || mapStatus === 'authenticating'
            ? 'authenticating'
            : eventStatus === 'connecting' || mapStatus === 'connecting'
              ? 'connecting'
              : eventStatus === 'closed' && mapStatus === 'closed'
                ? 'closed'
                : 'standby'

  useEffect(() => {
    if (!latestAlert) return
    // A battery that keeps draining updates its alert many times; announce each stage once.
    const signature = `${latestAlert.id}:${latestAlert.status}:${latestAlert.severity}`
    if (alertedRef.current.has(signature)) return
    alertedRef.current.add(signature)
    toast({
      kind:
        latestAlert.status === 'resolved'
          ? 'success'
          : latestAlert.severity === 'critical'
            ? 'error'
            : 'info',
      title:
        latestAlert.status === 'resolved'
          ? 'Alert resolved'
          : latestAlert.status === 'acknowledged'
            ? 'Alert acknowledged'
            : 'New fleet alert',
      description: alertTitle(latestAlert),
    })
  }, [latestAlert, toast])

  const openCount = openAlerts.data?.items.length ?? 0
  const openLabel = `${openCount}${openAlerts.data?.nextCursor ? '+' : ''}`
  const badge = (
    <ConnectionBadge
      status={connectionStatus}
      detail={`Events: ${eventStatus}. Map: ${mapStatus}.`}
    />
  )
  const logout = (
    <button
      type="button"
      onClick={() => clearSession('signed-out')}
      className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-white/6 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Log out"
      title="Log out"
    >
      <LogOut className="size-[18px]" strokeWidth={1.75} />
    </button>
  )

  return (
    <div className="min-h-svh bg-background text-foreground lg:pl-60">
      <ScrollRestoration />
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-background lg:flex"
        style={{ viewTransitionName: 'app-sidebar' }}
      >
        <Brand className="mx-3 mt-3 h-12 px-3" />
        <nav className="mt-3 grid gap-0.5 px-3" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              viewTransition
              key={to}
              to={to}
              // A saved dashboard has its own entry below.
              end={to === '/dashboards'}
              className={({ isActive }) => sideLink(isActive)}
            >
              {({ isActive }) => (
                <>
                  {isActive && <ActiveMark className="inset-0 rounded-lg" />}
                  <Icon
                    className={`size-[18px] shrink-0 ${isActive ? 'text-lamp' : ''}`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {label}
                  {label === 'Alerts' && openCount > 0 && (
                    <span className="ml-auto font-medium text-lamp">
                      {openLabel}
                      <span className="sr-only"> open</span>
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {Boolean(dashboards.data?.length) && (
          <nav
            className="mt-6 flex min-h-0 flex-col px-3 pb-3"
            aria-labelledby="saved-dashboards-heading"
          >
            <h2
              id="saved-dashboards-heading"
              className="px-3 pb-2 text-[13px] text-muted-foreground"
            >
              Dashboards
            </h2>
            <div className="grid gap-0.5 overflow-y-auto">
              {dashboards.data?.map((dashboard) => (
                <NavLink
                  viewTransition
                  key={dashboard.id}
                  to={`/dashboards/${dashboard.id}`}
                  title={dashboard.name}
                  className={({ isActive }) => sideLink(isActive)}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <ActiveMark className="inset-0 rounded-lg" />}
                      <LayoutThumbnail
                        widgets={dashboard.widgets}
                        className="h-3.5 w-[18px] rounded-[3px] bg-white/8"
                      />
                      <span className="truncate">{dashboard.name}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </nav>
        )}

        <div className="mt-auto border-t border-border px-6 pt-4 pb-3">
          {badge}
          <div className="mt-3 -mr-3 flex items-center justify-between gap-2">
            <p className="min-w-0 text-[13px] leading-snug">
              <span className="block truncate font-medium">{user?.displayName || user?.email}</span>
              <span className="block text-muted-foreground capitalize">{user?.role}</span>
            </p>
            {logout}
          </div>
        </div>
      </aside>

      <header
        className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-background px-4 sm:px-8 lg:hidden"
        style={{ viewTransitionName: 'app-header' }}
      >
        <Brand />
        <div className="flex items-center gap-3">
          {badge}
          {logout}
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="px-4 pt-6 pb-28 outline-none sm:px-8 lg:pt-8 lg:pb-16"
      >
        <h1 className="sr-only">{pageTitle(location.pathname)}</h1>
        <Outlet />
      </main>

      <nav
        aria-label="Main navigation"
        style={{ viewTransitionName: 'tab-bar' }}
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {navigation.map(({ to, label, icon: Icon }) => (
          <NavLink
            viewTransition
            key={to}
            to={to}
            className={({ isActive }) =>
              `relative flex h-16 flex-col items-center justify-center gap-1.5 text-[12px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${
                isActive ? 'text-foreground' : 'text-muted-foreground'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <ActiveMark className="top-2 left-1/2 h-7 w-14 -translate-x-1/2 rounded-lg" />
                )}
                <Icon
                  className={`size-5 ${isActive ? 'text-lamp' : ''}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {label}
                {label === 'Alerts' && openCount > 0 && (
                  <span
                    role="img"
                    className="absolute top-2.5 left-[calc(50%+0.5rem)] size-2 rounded-full bg-lamp"
                    aria-label={`${openLabel} open`}
                  />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

function sideLink(isActive: boolean) {
  return `relative flex h-9 items-center gap-2.5 rounded-lg px-3 text-[15px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${
    isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
  }`
}

function Brand({ className = '' }: { className?: string }) {
  return (
    <Link
      viewTransition
      to="/dashboards"
      className={`flex items-center gap-2.5 rounded-lg text-[16px] font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}
    >
      <img src="/favicon.svg" alt="" className="size-6" />
      Fleet Mission
    </Link>
  )
}
