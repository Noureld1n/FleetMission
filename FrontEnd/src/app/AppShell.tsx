import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { Bell, LayoutDashboard, LogOut, Map, MapPinned, Truck } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useRealtimeStore } from '@/features/realtime/store/realtimeStore'
import { useAlerts } from '@/features/alerts/hooks/useAlerts'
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

export function AppShell() {
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const eventStatus = useRealtimeStore((state) => state.eventStatus)
  const mapStatus = useRealtimeStore((state) => state.mapStatus)
  const latestAlert = useRealtimeStore((state) => state.latestAlert)
  const openAlerts = useAlerts({ limit: 1, status: 'open' })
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

  const hasOpenAlerts = Boolean(openAlerts.data?.items.length)

  return (
    <div className="min-h-svh bg-background text-foreground">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-semibold text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="flex h-14 items-stretch gap-8 px-4 sm:px-8">
          <Link
            to="/dashboards"
            className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.01em] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img src="/favicon.svg" alt="" className="size-7" />
            Fleet Mission
          </Link>

          <nav className="hidden items-stretch gap-1 md:flex" aria-label="Main navigation">
            {navigation.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `relative flex items-center px-3 text-[15px] font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset lg:px-4 ${
                    isActive
                      ? 'text-foreground shadow-[inset_0_-2px_0_var(--lamp)]'
                      : 'text-muted-foreground hover:text-foreground'
                  }`
                }
              >
                {label}
                {label === 'Alerts' && hasOpenAlerts && (
                  <span
                    role="img"
                    className="ml-2 size-2 rounded-full bg-lamp"
                    aria-label="Open alerts need attention"
                  />
                )}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-4">
            <ConnectionBadge
              status={connectionStatus}
              detail={`Events: ${eventStatus}. Map: ${mapStatus}.`}
            />
            <p className="hidden min-w-0 text-right text-[13px] leading-snug lg:block">
              <span className="block max-w-44 truncate font-medium">
                {user?.displayName || user?.email}
              </span>
              <span className="block text-muted-foreground capitalize">{user?.role}</span>
            </p>
            <button
              type="button"
              onClick={() => clearSession('signed-out')}
              className="grid size-10 place-items-center rounded-sm text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1440px] px-4 pt-8 pb-28 outline-none sm:px-8 md:pb-16"
      >
        <h1 className="sr-only">{pageTitle(location.pathname)}</h1>
        <Outlet />
      </main>

      <nav
        aria-label="Main navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {navigation.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `relative flex h-16 flex-col items-center justify-center gap-0.5 text-[12px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${
                isActive
                  ? 'text-foreground shadow-[inset_0_2px_0_var(--lamp)]'
                  : 'text-muted-foreground'
              }`
            }
          >
            <Icon className="size-5" aria-hidden="true" />
            {label}
            {label === 'Alerts' && hasOpenAlerts && (
              <span
                role="img"
                className="absolute top-2 left-[calc(50%+0.5rem)] size-2 rounded-full bg-lamp"
                aria-label="Open alerts need attention"
              />
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
