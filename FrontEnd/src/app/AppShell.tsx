import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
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

/** Slides to the next section on a page change. See-through, because it passes over the labels. */
function ActiveMark({ className }: { className: string }) {
  return (
    <span
      className={`pointer-events-none absolute rounded-full bg-white/8 ${className}`}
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
      <ScrollRestoration />
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-semibold text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header
        className="sticky top-0 z-30 border-b border-border bg-background"
        style={{ viewTransitionName: 'app-header' }}
      >
        <div className="flex h-16 items-center gap-4 px-4 sm:px-8 lg:gap-8">
          <Link
            viewTransition
            to="/dashboards"
            className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.01em] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img src="/favicon.svg" alt="" className="size-7" />
            Fleet Mission
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {navigation.map(({ to, label, icon: Icon }) => (
              <NavLink
                viewTransition
                key={to}
                to={to}
                className={({ isActive }) =>
                  `relative flex h-9 items-center gap-2 rounded-full px-2.5 text-[15px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring lg:px-3.5 ${
                    isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <ActiveMark className="inset-0" />}
                    <Icon
                      className={`hidden size-[17px] lg:block ${isActive ? 'text-lamp' : ''}`}
                      aria-hidden="true"
                    />
                    {label}
                    {label === 'Alerts' && hasOpenAlerts && (
                      <span
                        role="img"
                        className="size-2 rounded-full bg-lamp"
                        aria-label="Open alerts need attention"
                      />
                    )}
                  </>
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
              className="grid size-10 place-items-center rounded-full transition-colors text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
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
        style={{ viewTransitionName: 'tab-bar' }}
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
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
                {isActive && <ActiveMark className="top-2 left-1/2 h-7 w-14 -translate-x-1/2" />}
                <Icon className={`size-5 ${isActive ? 'text-lamp' : ''}`} aria-hidden="true" />
                {label}
                {label === 'Alerts' && hasOpenAlerts && (
                  <span
                    role="img"
                    className="absolute top-2.5 left-[calc(50%+0.5rem)] size-2 rounded-full bg-lamp"
                    aria-label="Open alerts need attention"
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
