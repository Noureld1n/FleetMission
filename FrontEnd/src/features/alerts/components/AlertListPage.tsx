import { useState } from 'react'
import { Link } from 'react-router'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  MapPinned,
  Truck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAcknowledgeAlert, useAlerts, useResolveAlert } from '@/features/alerts/hooks/useAlerts'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useRealtimeStore } from '@/features/realtime/store/realtimeStore'
import { ApiError } from '@/shared/api/http'
import { ConfirmDialog, EmptyState, ErrorState, PageSkeleton } from '@/shared/ui/Feedback'
import { useToast } from '@/shared/ui/useToast'
import type { AlertResponse, AlertSeverity, AlertStatus } from '@/shared/types/contracts'

const statuses: AlertStatus[] = ['open', 'acknowledged', 'resolved']
const severities: AlertSeverity[] = ['info', 'warning', 'critical']

const statusStyles: Record<AlertStatus, string> = {
  open: 'border-rose-400/25 bg-rose-400/10 text-rose-200',
  acknowledged: 'border-amber-400/25 bg-amber-400/10 text-amber-200',
  resolved: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200',
}

const severityStyles: Record<AlertSeverity, string> = {
  info: 'text-sky-200',
  warning: 'text-amber-200',
  critical: 'text-rose-200',
}

function alertTitle(alert: AlertResponse) {
  const message = alert.detail.message
  if (typeof message === 'string' && message.trim()) return message
  return alert.kind.replaceAll('_', ' ')
}

function alertDescription(alert: AlertResponse) {
  if (alert.kind === 'district_outage') {
    const districtName = alert.detail.district_name
    return typeof districtName === 'string'
      ? `Outage scenario affecting ${districtName}`
      : 'District outage scenario'
  }
  if (alert.kind === 'low_battery') return 'Vehicle battery level is below the alert threshold'
  return 'Vehicle telemetry has not been received within the offline threshold'
}

type PendingAction =
  { type: 'acknowledge'; alert: AlertResponse } | { type: 'resolve'; alert: AlertResponse } | null

export function AlertListPage() {
  const role = useAuthStore((state) => state.user?.role)
  const eventStatus = useRealtimeStore((state) => state.eventStatus)
  const [status, setStatus] = useState<AlertStatus | ''>('open')
  const [severity, setSeverity] = useState<AlertSeverity | ''>('')
  const [cursor, setCursor] = useState<string | undefined>()
  const [previous, setPrevious] = useState<Array<string | undefined>>([])
  const [pendingAction, setPendingAction] = useState<PendingAction>(null)
  const [actionError, setActionError] = useState('')
  const acknowledge = useAcknowledgeAlert()
  const resolve = useResolveAlert()
  const toast = useToast()
  const alerts = useAlerts({
    limit: 20,
    status: status || undefined,
    severity: severity || undefined,
    cursor,
  })

  function resetFilters() {
    setStatus('open')
    setSeverity('')
    setCursor(undefined)
    setPrevious([])
  }

  async function performAction() {
    if (!pendingAction || mutationPending) return
    setActionError('')
    try {
      const updated =
        pendingAction.type === 'acknowledge'
          ? await acknowledge.mutateAsync(pendingAction.alert.id)
          : await resolve.mutateAsync(pendingAction.alert.id)
      toast({
        kind: 'success',
        title: pendingAction.type === 'acknowledge' ? 'Alert acknowledged' : 'Alert resolved',
        description: alertTitle(updated),
      })
      setPendingAction(null)
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : 'The alert could not be updated. Try again.',
      )
    }
  }

  if (alerts.isPending) return <PageSkeleton rows={4} />
  if (alerts.isError)
    return (
      <ErrorState description="Alerts could not be loaded." onRetry={() => void alerts.refetch()} />
    )

  const page = alerts.data
  const mutationPending = acknowledge.isPending || resolve.isPending

  return (
    <section className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            Signal and response
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Alert center</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Follow tenant alerts and take action when your role allows it.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          <span className="size-1.5 rounded-full bg-amber-300" />
          {eventStatus === 'live'
            ? 'Live stream connected to this list'
            : eventStatus === 'stale'
              ? 'Live stream data may be stale'
              : 'Live stream reconnecting'}
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card/60 p-4">
        <label className="grid gap-1.5 text-[11px] font-medium text-muted-foreground">
          Status
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AlertStatus | '')
              setCursor(undefined)
              setPrevious([])
            }}
            className="h-10 min-w-40 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-[11px] font-medium text-muted-foreground">
          Severity
          <select
            value={severity}
            onChange={(event) => {
              setSeverity(event.target.value as AlertSeverity | '')
              setCursor(undefined)
              setPrevious([])
            }}
            className="h-10 min-w-40 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="">All severities</option>
            {severities.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        {(status !== 'open' || severity) && (
          <button
            type="button"
            onClick={resetFilters}
            className="h-10 px-3 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Reset filters
          </button>
        )}
      </div>

      {actionError && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-destructive/20 bg-destructive/[0.04] px-4 py-3 text-xs text-destructive"
        >
          {actionError}
        </p>
      )}

      {page.items.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title="No alerts match these filters"
            description="New tenant alerts will appear here automatically as the live stream receives them."
          />
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-3">
            {page.items.map((alert) => (
              <article
                key={alert.id}
                className="rounded-2xl border border-border bg-card/70 p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <div
                      className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                        alert.severity === 'critical'
                          ? 'bg-rose-400/10 text-rose-300'
                          : alert.severity === 'warning'
                            ? 'bg-amber-400/10 text-amber-300'
                            : 'bg-sky-400/10 text-sky-300'
                      }`}
                    >
                      {alert.status === 'resolved' ? (
                        <CheckCircle2 className="size-5" />
                      ) : (
                        <AlertTriangle className="size-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold capitalize">{alertTitle(alert)}</h3>
                        <span
                          className={`text-[10px] font-semibold uppercase ${severityStyles[alert.severity]}`}
                        >
                          {alert.severity}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {alertDescription(alert)}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="size-3" />
                          Opened {new Date(alert.openedAt).toLocaleString()}
                        </span>
                        {alert.vehicleId && (
                          <Link
                            to={`/vehicles/${alert.vehicleId}`}
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            <Truck className="size-3" />
                            Vehicle
                          </Link>
                        )}
                        {alert.districtId && (
                          <Link
                            to={`/map?district=${alert.districtId}`}
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            <MapPinned className="size-3" />
                            District
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold capitalize ${statusStyles[alert.status]}`}
                    >
                      {alert.status}
                    </span>
                    {role === 'operator' && alert.status === 'open' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPendingAction({ type: 'acknowledge', alert })}
                      >
                        Acknowledge
                      </Button>
                    )}
                    {role === 'operator' && alert.status !== 'resolved' && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setPendingAction({ type: 'resolve', alert })}
                      >
                        Resolve
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Showing {page.items.length} alerts</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={previous.length === 0 || alerts.isFetching}
                onClick={() => {
                  const stack = [...previous]
                  const previousCursor = stack.pop()
                  setPrevious(stack)
                  setCursor(previousCursor)
                }}
              >
                <ArrowLeft className="size-3.5" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!page.nextCursor || alerts.isFetching}
                onClick={() => {
                  if (page.nextCursor) {
                    setPrevious((stack) => [...stack, cursor])
                    setCursor(page.nextCursor)
                  }
                }}
              >
                Next
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={pendingAction !== null}
        title={
          pendingAction?.type === 'acknowledge' ? 'Acknowledge this alert?' : 'Resolve this alert?'
        }
        description={
          pendingAction
            ? `${alertTitle(pendingAction.alert)}. ${
                pendingAction.type === 'acknowledge'
                  ? 'The alert will remain visible until it is resolved.'
                  : 'This records that the incident has been handled.'
              }`
            : ''
        }
        confirmLabel={
          mutationPending
            ? 'Updating…'
            : pendingAction?.type === 'acknowledge'
              ? 'Acknowledge'
              : 'Resolve alert'
        }
        confirmDisabled={mutationPending}
        onCancel={() => {
          if (!mutationPending) setPendingAction(null)
        }}
        onConfirm={() => void performAction()}
      />
    </section>
  )
}
