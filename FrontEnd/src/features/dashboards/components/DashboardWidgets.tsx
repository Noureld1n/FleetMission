import { Activity, Bell, Map, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { useFleetMetrics, useFleetSummary } from '@/features/fleet/hooks/useFleetData'
import { useAlerts } from '@/features/alerts/hooks/useAlerts'
import { DashboardMapWidget } from '@/features/dashboards/components/DashboardMapWidget'
import { StreamingFleetChart } from '@/features/metrics/components/StreamingFleetChart'
import { EmptyState, ErrorState, PageSkeleton } from '@/shared/ui/Feedback'
import type {
  DashboardWidget,
  FleetSummaryResponse,
  VehicleStatus,
  WidgetType,
} from '@/shared/types/contracts'
import { useRealtimeStore } from '@/features/realtime/store/realtimeStore'

export type DashboardWidgetDraft = Omit<DashboardWidget, 'id'> & { id: string }

const widgetMetadata: Record<WidgetType, { title: string; icon: typeof Map }> = {
  map: { title: 'Live map', icon: Map },
  live_chart: { title: 'Fleet battery history', icon: Activity },
  status_tiles: { title: 'Fleet status', icon: Activity },
  alert_list: { title: 'Open alerts', icon: Bell },
}

export function DashboardWidgetCard({
  widget,
  editable,
  duplicateMap,
  onRemove,
}: {
  widget: DashboardWidgetDraft
  editable: boolean
  duplicateMap: boolean
  onRemove: (id: string) => void
}) {
  const metadata = widgetMetadata[widget.type]
  const Icon = metadata.icon
  return (
    <article className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card/85 shadow-lg shadow-black/5">
      <header
        className={`dashboard-widget-handle flex min-h-12 items-center justify-between gap-3 border-b border-border/80 px-4 py-3 ${editable ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        <div className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <Icon className="size-4 shrink-0 text-primary" />
          <span className="truncate">{metadata.title}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden text-[10px] text-muted-foreground sm:inline">
            {widget.gridW} × {widget.gridH}
          </span>
          {editable && (
            <button
              type="button"
              aria-label={`Remove ${metadata.title} widget`}
              onClick={() => onRemove(widget.id)}
              className="rounded-md p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      </header>
      <div
        className={`min-h-0 flex-1 p-3 ${widget.type === 'map' || widget.type === 'live_chart' ? 'flex flex-col' : ''}`}
      >
        <WidgetBody widget={widget} duplicateMap={duplicateMap} />
      </div>
    </article>
  )
}

function WidgetBody({
  widget,
  duplicateMap,
}: {
  widget: DashboardWidgetDraft
  duplicateMap: boolean
}) {
  if (widget.type === 'map') {
    return duplicateMap ? (
      <div className="grid min-h-52 flex-1 place-items-center rounded-xl border border-dashed border-amber-300/20 bg-amber-300/[0.035] p-5 text-center text-xs text-amber-100">
        Only one live map can be active in a dashboard. Remove this duplicate map widget.
      </div>
    ) : (
      <DashboardMapWidget />
    )
  }
  if (widget.type === 'live_chart') return <DashboardLiveChart />
  if (widget.type === 'status_tiles') return <StatusTiles config={widget.config} />
  return <DashboardAlertsWidget config={widget.config} />
}

const metricsRange = {
  from: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  to: new Date().toISOString(),
}

function DashboardLiveChart() {
  const query = useFleetMetrics(metricsRange)
  if (query.isPending) return <PageSkeleton rows={1} />
  if (query.isError)
    return (
      <ErrorState
        description="Fleet history is unavailable right now."
        onRetry={() => void query.refetch()}
      />
    )
  return <StreamingFleetChart history={query.data.points} fillContainer />
}

const statusTileStyles: Record<VehicleStatus, { label: string; color: string }> = {
  active: { label: 'Active', color: 'text-emerald-300' },
  idle: { label: 'Idle', color: 'text-slate-300' },
  charging: { label: 'Charging', color: 'text-sky-300' },
  offline: { label: 'Offline', color: 'text-amber-300' },
  fault: { label: 'Fault', color: 'text-rose-300' },
}

function StatusTiles({ config }: { config: Record<string, unknown> }) {
  const summary = useFleetSummary()
  const latestMetric = useRealtimeStore((state) => state.latestMetric)
  const configuredStatuses = Array.isArray(config.statuses)
    ? config.statuses.filter(
        (status): status is VehicleStatus =>
          typeof status === 'string' && status in statusTileStyles,
      )
    : (Object.keys(statusTileStyles) as VehicleStatus[])
  const statuses = configuredStatuses.length
    ? configuredStatuses
    : (Object.keys(statusTileStyles) as VehicleStatus[])
  if (summary.isPending) return <PageSkeleton rows={1} />
  if (summary.isError)
    return (
      <ErrorState
        description="Fleet-wide status counts could not be loaded."
        onRetry={() => void summary.refetch()}
      />
    )

  const counts = summary.data as FleetSummaryResponse
  return (
    <div className="grid min-h-48 gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {statuses.map((status) => (
          <div key={status} className="rounded-xl border border-border/80 bg-background/40 p-3">
            <p className={`text-xl font-semibold ${statusTileStyles[status].color}`}>
              {counts[status].toLocaleString()}
            </p>
            <p className="mt-1 text-[10px] font-medium text-muted-foreground uppercase">
              {statusTileStyles[status].label}
            </p>
          </div>
        ))}
      </div>
      <div className="flex items-end justify-between gap-3 rounded-xl border border-border/80 bg-background/40 p-3">
        <div>
          <p className="text-[10px] font-medium text-muted-foreground uppercase">Fleet total</p>
          <p className="mt-1 text-lg font-semibold">{counts.total.toLocaleString()}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-muted-foreground">Average battery</p>
          <p className="mt-1 text-sm font-semibold text-primary">
            {latestMetric?.batteryAverage == null
              ? 'Awaiting live metric'
              : `${latestMetric.batteryAverage.toFixed(1)}%`}
          </p>
        </div>
      </div>
    </div>
  )
}

function DashboardAlertsWidget({ config }: { config: Record<string, unknown> }) {
  const status = ['open', 'acknowledged', 'resolved'].includes(String(config.status))
    ? String(config.status)
    : 'open'
  const severity = ['info', 'warning', 'critical'].includes(String(config.severity))
    ? String(config.severity)
    : undefined
  const query = useAlerts({ limit: 6, status, severity })
  if (query.isPending) return <PageSkeleton rows={1} />
  if (query.isError)
    return (
      <ErrorState
        description="Alerts could not be loaded for this widget."
        onRetry={() => void query.refetch()}
      />
    )
  if (query.data.items.length === 0)
    return (
      <EmptyState
        title="No matching alerts"
        description="New open alerts for this tenant will appear here."
      />
    )

  return (
    <div className="grid gap-2">
      {query.data.items.map((alert) => {
        const color =
          alert.severity === 'critical'
            ? 'text-rose-300'
            : alert.severity === 'warning'
              ? 'text-amber-200'
              : 'text-sky-200'
        const message =
          typeof alert.detail.message === 'string'
            ? alert.detail.message
            : alert.kind.replaceAll('_', ' ')
        return (
          <div key={alert.id} className="rounded-xl border border-border/80 bg-background/40 p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-medium capitalize">{message}</p>
              <span className={`shrink-0 text-[9px] font-semibold uppercase ${color}`}>
                {alert.severity}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
              <span>{new Date(alert.openedAt).toLocaleString()}</span>
              {alert.vehicleId ? (
                <Link className="text-primary hover:underline" to={`/vehicles/${alert.vehicleId}`}>
                  Vehicle
                </Link>
              ) : alert.districtId ? (
                <Link className="text-primary hover:underline" to="/districts">
                  District
                </Link>
              ) : (
                <span className="capitalize">{alert.status}</span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
