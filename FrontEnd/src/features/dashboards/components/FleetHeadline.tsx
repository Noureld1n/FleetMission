import { Link } from 'react-router'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useFleetSummary } from '@/features/fleet/hooks/useFleetData'
import { ErrorState } from '@/shared/ui/Feedback'
import { pageClass, rowClass } from '@/shared/ui/field'
import { StatusDot } from '@/shared/ui/StatusDot'
import type { FleetSummaryResponse, VehicleStatus } from '@/shared/types/contracts'

const statuses: VehicleStatus[] = ['active', 'idle', 'charging', 'offline', 'fault']

const barPaint: Record<VehicleStatus, string> = {
  active: 'bg-live',
  idle: 'bg-idle',
  charging: 'bg-charge',
  offline: 'border border-lamp',
  fault: 'bg-fault',
}

function headline({ total, offline, fault }: FleetSummaryResponse) {
  const down = offline + fault
  if (total === 0) return 'No vehicles registered yet'
  if (down === 0)
    return total === 1
      ? 'Your vehicle is in service'
      : `All ${total.toLocaleString()} vehicles are in service`
  return `${down.toLocaleString()} of ${total.toLocaleString()} vehicles ${down === 1 ? 'is' : 'are'} out of service`
}

export function FleetHeadline() {
  const tenantName = useAuthStore((state) => state.user?.tenantName)
  const summary = useFleetSummary()

  if (summary.isError)
    return (
      <ErrorState
        title="Fleet status could not load"
        description="The counts for this fleet did not arrive."
        onRetry={() => void summary.refetch()}
      />
    )

  return (
    <div aria-busy={summary.isPending} className={pageClass}>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
        <div>
          <p className="text-[15px] text-muted-foreground">{tenantName}</p>
          <h2 className="mt-1 text-[1.75rem] leading-[1.15] font-medium tracking-[-0.015em] text-balance">
            {summary.data ? headline(summary.data) : 'Checking the fleet'}
          </h2>
        </div>
        <ul className="-mx-3 grid min-h-14 grid-cols-3 gap-y-1 sm:flex">
          {summary.data &&
            statuses.map((status) => (
              <li key={status}>
                <Link
                  viewTransition
                  to={`/vehicles?status=${status}`}
                  className={`block rounded-lg px-3 py-1.5 ${rowClass}`}
                >
                  <span className="block text-2xl leading-7 font-medium">
                    {summary.data[status].toLocaleString()}
                  </span>{' '}
                  <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                    <StatusDot status={status} className="size-2" />
                    {status}
                  </span>
                </Link>
              </li>
            ))}
        </ul>
      </div>
      {summary.data && summary.data.total > 0 && (
        <div className="mt-4 flex h-1.5 gap-1" aria-hidden="true">
          {statuses.map(
            (status) =>
              summary.data[status] > 0 && (
                <span
                  key={status}
                  className={`min-w-2 rounded-full ${barPaint[status]}`}
                  style={{ flexGrow: summary.data[status] }}
                />
              ),
          )}
        </div>
      )}
    </div>
  )
}
