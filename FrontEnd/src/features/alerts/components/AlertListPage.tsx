import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { AlertIcon } from '@/features/alerts/components/AlertIcon'
import { useAcknowledgeAlert, useAlerts, useResolveAlert } from '@/features/alerts/hooks/useAlerts'
import { alertAge, alertTitle, severityPaint } from '@/features/alerts/lib/alertText'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useDistricts, useVehicleKinds } from '@/features/fleet/hooks/useFleetData'
import { ApiError } from '@/shared/api/http'
import { capitalize, formatDateTime } from '@/shared/lib/format'
import {
  AlertSeveritySchema,
  AlertStatusSchema,
  type AlertResponse,
} from '@/shared/types/contracts'
import { Segmented, SelectField } from '@/shared/ui/Controls'
import { ConfirmDialog, EmptyState, ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import { panelClass, textButtonClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { Pager } from '@/shared/ui/Pager'
import { useCursorPages } from '@/shared/ui/useCursorPages'
import { useToast } from '@/shared/ui/useToast'

type Action = { type: 'acknowledge' | 'resolve'; alert: AlertResponse }

function headline(items: AlertResponse[] | undefined, status: string, more: boolean) {
  if (!items) return 'Alerts'
  const adjective = status || 'recorded'
  if (items.length === 0) return `No ${adjective} alerts`
  if (more) return `More than ${items.length} ${adjective} alerts`
  return `${items.length} ${adjective} ${items.length === 1 ? 'alert' : 'alerts'}`
}

export function AlertListPage() {
  const canAct = useAuthStore((state) => state.user?.role === 'operator')
  const [params, setParams] = useSearchParams()
  // Open alerts are the default, so "all" has to be spelled out in the address.
  const status =
    params.get('status') === 'all'
      ? ''
      : AlertStatusSchema.catch('open').parse(params.get('status'))
  const severity = AlertSeveritySchema.safeParse(params.get('severity')).data ?? ''
  const [action, setAction] = useState<Action | null>(null)
  const [actionError, setActionError] = useState('')
  const pages = useCursorPages()
  const acknowledge = useAcknowledgeAlert()
  const resolve = useResolveAlert()
  const vehicles = useVehicleKinds()
  const districts = useDistricts()
  const toast = useToast()
  const alerts = useAlerts({
    limit: 20,
    status: status || undefined,
    severity: severity || undefined,
    cursor: pages.cursor,
  })
  const busy = acknowledge.isPending || resolve.isPending
  const items = alerts.data?.items

  // Handling the last alert on a later page would leave that page empty.
  const strandedPage = pages.hasPrevious && items?.length === 0
  const { previous } = pages
  useEffect(() => {
    if (strandedPage) previous()
  }, [previous, strandedPage])

  function setFilters(nextStatus: string, nextSeverity: string) {
    const next = new URLSearchParams()
    if (nextStatus !== 'open') next.set('status', nextStatus || 'all')
    if (nextSeverity) next.set('severity', nextSeverity)
    setParams(next, { replace: true, preventScrollReset: true })
    pages.reset()
  }

  function ask(next: Action) {
    setActionError('')
    setAction(next)
  }

  async function run() {
    if (!action || busy) return
    setActionError('')
    try {
      const mutation = action.type === 'acknowledge' ? acknowledge : resolve
      const updated = await mutation.mutateAsync(action.alert.id)
      toast({
        kind: 'success',
        title: action.type === 'acknowledge' ? 'Alert acknowledged' : 'Alert resolved',
        description: alertTitle(updated),
      })
      setAction(null)
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : 'The alert could not be updated. Try again.',
      )
    }
  }

  return (
    <section>
      <PageHeading
        title={headline(items, status, pages.hasPrevious || Boolean(alerts.data?.nextCursor))}
        description="Newest first. New alerts join the list as they are raised."
      />
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <Segmented
          label="Status"
          value={status}
          onChange={(value) => setFilters(value, severity)}
          options={[
            ...AlertStatusSchema.options.map((value) => ({ value, label: capitalize(value) })),
            { value: '', label: 'All' },
          ]}
        />
        <SelectField
          label="Severity"
          value={severity}
          onChange={(value) => setFilters(status, value)}
          options={[
            { value: '', label: 'All severities' },
            ...AlertSeveritySchema.options.map((value) => ({ value, label: capitalize(value) })),
          ]}
        />
        {(status !== 'open' || severity) && (
          <button type="button" onClick={() => setFilters('open', '')} className={textButtonClass}>
            Reset filters
          </button>
        )}
      </div>

      <div className={`mt-6 ${panelClass}`}>
        {alerts.isPending || strandedPage ? (
          <RowsSkeleton rows={5} label="Loading alerts" />
        ) : alerts.isError ? (
          <ErrorState
            title="Alerts could not load"
            description="The alert list did not arrive."
            onRetry={() => void alerts.refetch()}
          />
        ) : alerts.data.items.length === 0 ? (
          <EmptyState
            title={status === 'open' && !severity ? 'Nothing needs attention' : 'Nothing matches'}
            description={
              status === 'open' && !severity
                ? 'New alerts appear here as they are raised.'
                : 'Change the status or severity to see other alerts.'
            }
          />
        ) : (
          <ul>
            {alerts.data.items.map((alert) => {
              const vehicle = vehicles.data?.find(({ id }) => id === alert.vehicleId)
              const district = districts.data?.find(({ id }) => id === alert.districtId)
              return (
                <li
                  key={alert.id}
                  className="flex flex-col gap-3 border-t border-border px-4 py-4 first:border-t-0 sm:flex-row sm:items-center sm:justify-between sm:gap-8 md:px-5"
                >
                  <div className="flex min-w-0 gap-3.5">
                    <AlertIcon alert={alert} />
                    <div className="min-w-0">
                      <h3 className="text-[15px] leading-snug font-medium">{alertTitle(alert)}</h3>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
                        <span className={`font-medium capitalize ${severityPaint[alert.severity]}`}>
                          {alert.severity}
                        </span>
                        <span title={`Opened ${formatDateTime(alert.openedAt)}`}>
                          {alertAge(alert)}
                        </span>
                        {alert.vehicleId && (
                          <Link
                            viewTransition
                            to={`/vehicles/${alert.vehicleId}`}
                            className="underline underline-offset-4 hover:text-foreground"
                          >
                            {vehicle?.externalRef ?? 'Open vehicle'}
                          </Link>
                        )}
                        {alert.districtId && (
                          <Link
                            viewTransition
                            to={`/map?district=${alert.districtId}`}
                            className="underline underline-offset-4 hover:text-foreground"
                          >
                            {district ? `${district.name} on the map` : 'Open district on the map'}
                          </Link>
                        )}
                      </p>
                    </div>
                  </div>
                  {canAct && alert.status !== 'resolved' && (
                    <div className="flex shrink-0 gap-2 pl-[3.125rem] sm:pl-0">
                      {alert.status === 'open' && (
                        <Button
                          variant="outline"
                          onClick={() => ask({ type: 'acknowledge', alert })}
                        >
                          Acknowledge
                        </Button>
                      )}
                      <Button variant="outline" onClick={() => ask({ type: 'resolve', alert })}>
                        Resolve
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <Pager pages={pages} nextCursor={alerts.data?.nextCursor ?? null} busy={alerts.isFetching} />

      <ConfirmDialog
        open={action !== null}
        title={action?.type === 'acknowledge' ? 'Acknowledge this alert?' : 'Resolve this alert?'}
        description={
          action
            ? `${alertTitle(action.alert).replace(/\.$/, '')}. ${
                action.type === 'acknowledge'
                  ? 'It stays on the list, marked as seen, until someone resolves it.'
                  : 'This records that the problem has been handled.'
              }`
            : ''
        }
        confirmLabel={
          busy ? 'Saving…' : action?.type === 'acknowledge' ? 'Acknowledge' : 'Resolve alert'
        }
        busy={busy}
        error={actionError}
        onCancel={() => setAction(null)}
        onConfirm={() => void run()}
      />
    </section>
  )
}
