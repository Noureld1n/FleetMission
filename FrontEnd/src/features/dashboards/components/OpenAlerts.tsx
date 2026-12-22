import { Link } from 'react-router'
import { AlertRows } from '@/features/alerts/components/AlertRows'
import { useAlerts } from '@/features/alerts/hooks/useAlerts'
import { ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'

const severityRank = { critical: 0, warning: 1, info: 2 }

export function OpenAlerts() {
  const alerts = useAlerts({ limit: 4, status: 'open' })
  const items = [...(alerts.data?.items ?? [])].sort(
    (left, right) => severityRank[left.severity] - severityRank[right.severity],
  )
  return (
    <section aria-labelledby="alerts-heading">
      <div className="flex items-baseline justify-between gap-4">
        <h3 id="alerts-heading" className="text-lg leading-tight font-semibold">
          Open alerts
        </h3>
        <Link
          viewTransition
          to="/alerts"
          className="text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          See all alerts
        </Link>
      </div>
      <div className="-mx-2 mt-2">
        {alerts.isPending ? (
          <RowsSkeleton rows={3} label="Loading alerts" />
        ) : alerts.isError ? (
          <ErrorState
            title="Alerts could not load"
            description="Open alerts did not arrive."
            onRetry={() => void alerts.refetch()}
          />
        ) : items.length === 0 ? (
          <p className="py-6 text-[15px] text-muted-foreground">
            Nothing is open. New alerts appear here as they are raised.
          </p>
        ) : (
          <AlertRows alerts={items} />
        )}
      </div>
    </section>
  )
}
