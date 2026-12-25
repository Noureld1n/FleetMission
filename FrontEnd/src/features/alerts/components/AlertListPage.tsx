import { lazy, Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { AlertDetail } from '@/features/alerts/components/AlertDetail'
import { AlertSummary } from '@/features/alerts/components/AlertSummary'
import { useAlertSubject } from '@/features/alerts/hooks/useAlertSubject'
import { useAcknowledgeAlert, useAlerts, useResolveAlert } from '@/features/alerts/hooks/useAlerts'
import { alertTitle, severityRank } from '@/features/alerts/lib/alertText'
import { useAuthStore } from '@/features/auth/store/authStore'
import { ApiError } from '@/shared/api/http'
import { capitalize } from '@/shared/lib/format'
import {
  AlertSeveritySchema,
  AlertStatusSchema,
  type AlertResponse,
} from '@/shared/types/contracts'
import { Segmented, SelectField } from '@/shared/ui/Controls'
import { ConfirmDialog, EmptyState, ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import { pageClass, rowClass, textButtonClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { Pager } from '@/shared/ui/Pager'
import { useCursorPages } from '@/shared/ui/useCursorPages'
import { useMediaQuery } from '@/shared/ui/useMediaQuery'
import { useToast } from '@/shared/ui/useToast'

const NightMap = lazy(() => import('@/features/map/components/NightMap'))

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
  const subjectOf = useAlertSubject()
  // Wide windows show the chosen alert beside the queue, others unfold it in place.
  const wide = useMediaQuery('(min-width: 1280px)')
  const toast = useToast()
  const alerts = useAlerts({
    // Severity order only holds within one page, so the page is as long as the API allows.
    limit: 100,
    status: status || undefined,
    severity: severity || undefined,
    cursor: pages.cursor,
  })
  const busy = acknowledge.isPending || resolve.isPending
  const items = alerts.data?.items
  const bySeverity = items?.toSorted(
    (left, right) => severityRank[left.severity] - severityRank[right.severity],
  )
  const chosenId = params.get('alert')
  const inQueue = (wanted: string | null) => bySeverity?.find(({ id }) => id === wanted)
  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const chosen = inQueue(chosenId) ?? (wide ? (inQueue(pinnedId) ?? bySeverity?.[0]) : undefined)
  // New alerts can take the first row; the detail must not change under a click on Resolve.
  if (wide && chosen && chosen.id !== pinnedId) setPinnedId(chosen.id)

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

  function choose(id: string | null) {
    // The address itself, because `params` lags behind it when two changes come close together.
    const next = new URLSearchParams(window.location.search)
    if (id) next.set('alert', id)
    else next.delete('alert')
    setParams(next, { replace: true, preventScrollReset: true })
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

  const subject = chosen && subjectOf(chosen)
  const { retiredAt, latestState } = subject?.vehicle ?? {}
  // The map cannot mark a vehicle without a position, so it frames the district instead.
  const unplaced =
    subject?.vehicle && (retiredAt || latestState?.lat == null || latestState.lon == null)

  const detail = chosen && (
    <AlertDetail
      alert={chosen}
      onAcknowledge={
        canAct && chosen.status === 'open'
          ? () => ask({ type: 'acknowledge', alert: chosen })
          : undefined
      }
      onResolve={
        canAct && chosen.status !== 'resolved'
          ? () => ask({ type: 'resolve', alert: chosen })
          : undefined
      }
    />
  )

  return (
    <section className={pageClass}>
      <PageHeading
        title={headline(items, status, pages.hasPrevious || Boolean(alerts.data?.nextCursor))}
      />
      <div className="mt-5 flex flex-wrap items-center gap-3">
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
          hideLabel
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

      {alerts.isPending || strandedPage ? (
        <RowsSkeleton rows={5} label="Loading alerts" />
      ) : alerts.isError ? (
        <ErrorState
          title="Alerts could not load"
          description="The alert list did not arrive."
          onRetry={() => void alerts.refetch()}
        />
      ) : !bySeverity?.length ? (
        <EmptyState
          title={status === 'open' && !severity ? 'Nothing needs attention' : 'Nothing matches'}
          description={
            status === 'open' && !severity
              ? 'New alerts appear here as they are raised.'
              : 'Change the status or severity to see other alerts.'
          }
        />
      ) : (
        <div className="mt-6 grid border-t border-border xl:grid-cols-[23rem_minmax(0,1fr)]">
          <div className="xl:border-r xl:border-border xl:pr-6">
            {AlertSeveritySchema.options
              .toSorted((left, right) => severityRank[left] - severityRank[right])
              .map((level) => {
                const group = bySeverity.filter((alert) => alert.severity === level)
                if (!group.length) return null
                return (
                  <section key={level} aria-label={`${capitalize(level)} alerts`}>
                    <h3 className="flex justify-between px-3 pt-5 pb-2 text-[13px] text-muted-foreground">
                      {capitalize(level)}
                      <span className="tabular-nums">{group.length}</span>
                    </h3>
                    <ul>
                      {group.map((alert) => {
                        const active = alert.id === chosen?.id
                        return (
                          <li
                            key={alert.id}
                            className="border-b border-border last:border-b-0 xl:border-b-0"
                          >
                            <button
                              type="button"
                              aria-expanded={wide ? undefined : active}
                              aria-current={wide && active ? 'true' : undefined}
                              onClick={() => choose(active && !wide ? null : alert.id)}
                              className={`flex w-full gap-3 rounded-lg px-3 py-3 text-left ${rowClass} ${active ? 'bg-white/6' : ''}`}
                            >
                              <AlertSummary alert={alert} subject={subjectOf(alert).name} />
                            </button>
                            {active && !wide && <div className="px-3 pt-3 pb-6">{detail}</div>}
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                )
              })}
            <Pager pages={pages} nextCursor={alerts.data.nextCursor} busy={alerts.isFetching} />
          </div>
          {wide && chosen && (
            <aside
              aria-label="Chosen alert"
              className="sticky top-0 flex h-[calc(100svh-9.5rem)] max-h-[50rem] min-h-[34rem] flex-col gap-6 self-start pt-6 pb-8 pl-8"
            >
              {detail}
              <div className="min-h-0 grow overflow-hidden rounded-2xl border border-border">
                <Suspense fallback={<div className="h-full bg-card" aria-label="Loading map" />}>
                  <NightMap
                    label="Where the alert is"
                    selectedId={chosen.vehicleId}
                    districtId={chosen.vehicleId && !unplaced ? undefined : subject?.district?.id}
                  />
                </Suspense>
              </div>
            </aside>
          )}
        </div>
      )}

      <ConfirmDialog
        open={action !== null}
        title={action?.type === 'acknowledge' ? 'Acknowledge this alert?' : 'Resolve this alert?'}
        description={
          action
            ? `${subjectOf(action.alert).name}: ${alertTitle(action.alert).replace(/\.$/, '')}. ${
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
