import { lazy, Suspense } from 'react'
import { X } from 'lucide-react'
import { AlertRows } from '@/features/alerts/components/AlertRows'
import { useAlerts } from '@/features/alerts/hooks/useAlerts'
import type { WidgetDraft } from '@/features/dashboards/lib/layout'
import {
  useFleetMetrics,
  useFleetSummary,
  useVehicleKinds,
} from '@/features/fleet/hooks/useFleetData'
import { StreamingFleetChart } from '@/features/metrics/components/StreamingFleetChart'
import { useRealtimeStore } from '@/features/realtime/store/realtimeStore'
import { capitalize } from '@/shared/lib/format'
import {
  AlertSeveritySchema,
  AlertStatusSchema,
  VehicleStatusSchema,
  type VehicleStatus,
} from '@/shared/types/contracts'
import { ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import { panelClass } from '@/shared/ui/field'
import { StatusDot } from '@/shared/ui/StatusDot'

const NightMap = lazy(() => import('@/features/map/components/NightMap'))
const allStatuses: VehicleStatus[] = ['active', 'idle', 'charging', 'offline', 'fault']

function widgetTitle({ type, config }: WidgetDraft) {
  if (type === 'map') return 'Live map'
  if (type === 'live_chart') return 'Average battery, last 24 hours'
  if (type === 'status_tiles') return 'Fleet status'
  return `${capitalize(alertFilter(config).status)} alerts`
}

function alertFilter(config: Record<string, unknown>) {
  return {
    status: AlertStatusSchema.catch('open').parse(config.status),
    severity: AlertSeveritySchema.safeParse(config.severity).data,
  }
}

export function DashboardWidgetPanel({
  widget,
  editing,
  movable,
  duplicateMap,
  onRemove,
}: {
  widget: WidgetDraft
  editing: boolean
  movable: boolean
  duplicateMap: boolean
  onRemove: (id: string) => void
}) {
  const title = widgetTitle(widget)
  return (
    <section
      aria-label={title}
      className={`flex h-full min-h-0 flex-col ${panelClass} ${editing ? 'border-input' : ''}`}
    >
      <header
        className={`dashboard-widget-handle flex min-h-12 px-4 shrink-0 items-center justify-between gap-3 ${movable ? 'cursor-grab select-none active:cursor-grabbing' : ''}`}
      >
        <h3 className="truncate text-[15px] font-medium">{title}</h3>
        {editing && (
          <button
            type="button"
            aria-label={`Remove ${title}`}
            onClick={() => onRemove(widget.id)}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" />
          </button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto border-t border-border">
        <WidgetBody widget={widget} duplicateMap={duplicateMap} />
      </div>
    </section>
  )
}

function WidgetBody({ widget, duplicateMap }: { widget: WidgetDraft; duplicateMap: boolean }) {
  if (widget.type === 'map')
    return duplicateMap ? (
      <p className="p-4 text-[15px] text-lamp">
        A dashboard can show one map. Remove this second one.
      </p>
    ) : (
      <div className="dashboard-widget-map h-full">
        <Suspense fallback={<div className="h-full bg-card" aria-label="Loading map" />}>
          <NightMap />
        </Suspense>
      </div>
    )
  if (widget.type === 'live_chart') return <BatteryChart />
  if (widget.type === 'status_tiles') return <FleetStatus config={widget.config} />
  return <AlertList config={widget.config} />
}

function BatteryChart() {
  const metrics = useFleetMetrics()
  if (metrics.isPending)
    return <div className="h-full bg-card motion-safe:animate-pulse" aria-label="Loading chart" />
  if (metrics.isError)
    return (
      <ErrorState
        title="Battery history could not load"
        description="The last 24 hours did not arrive."
        onRetry={() => void metrics.refetch()}
      />
    )
  return <StreamingFleetChart history={metrics.data.points} />
}

function FleetStatus({ config }: { config: Record<string, unknown> }) {
  const summary = useFleetSummary()
  const vehicles = useVehicleKinds()
  const metric = useRealtimeStore((state) => state.latestMetric?.batteryAverage)
  if (summary.isPending) return <RowsSkeleton rows={4} label="Loading fleet status" />
  if (summary.isError)
    return (
      <ErrorState
        title="Fleet status could not load"
        description="The vehicle counts did not arrive."
        onRetry={() => void summary.refetch()}
      />
    )
  const chosen = Array.isArray(config.statuses)
    ? config.statuses.flatMap((value) => VehicleStatusSchema.safeParse(value).data ?? [])
    : []
  const levels = (vehicles.data ?? []).flatMap((vehicle) =>
    vehicle.retiredAt ? [] : (vehicle.latestState?.battery ?? []),
  )
  // The live figure covers one minute of readings; before the first arrives, use the last known.
  const average =
    metric ?? (levels.length ? levels.reduce((sum, level) => sum + level, 0) / levels.length : null)
  return (
    <dl className="px-4 text-[15px]">
      {(chosen.length ? chosen : allStatuses).map((status) => (
        <div key={status} className="flex justify-between border-b border-border py-1.5">
          <dt className="flex items-center gap-2">
            <StatusDot status={status} />
            {capitalize(status)}
          </dt>
          <dd className="font-medium tabular-nums">{summary.data[status].toLocaleString()}</dd>
        </div>
      ))}
      <div className="flex justify-between border-b border-border py-1.5">
        <dt>All vehicles</dt>
        <dd className="font-medium tabular-nums">{summary.data.total.toLocaleString()}</dd>
      </div>
      <div className="flex justify-between py-1.5">
        <dt>Average battery</dt>
        <dd className="font-medium tabular-nums">
          {average == null ? 'No reading' : `${Math.round(average)}%`}
        </dd>
      </div>
    </dl>
  )
}

function AlertList({ config }: { config: Record<string, unknown> }) {
  const filter = alertFilter(config)
  const alerts = useAlerts({ limit: 10, ...filter })
  if (alerts.isPending) return <RowsSkeleton rows={3} label="Loading alerts" />
  if (alerts.isError)
    return (
      <ErrorState
        title="Alerts could not load"
        description="The alert list did not arrive."
        onRetry={() => void alerts.refetch()}
      />
    )
  if (alerts.data.items.length === 0)
    return (
      <p className="p-4 text-[15px] text-muted-foreground">
        {filter.status === 'open' ? 'Nothing is open.' : `No ${filter.status} alerts.`}
      </p>
    )
  return (
    <div className="px-2">
      <AlertRows alerts={alerts.data.items} />
    </div>
  )
}
