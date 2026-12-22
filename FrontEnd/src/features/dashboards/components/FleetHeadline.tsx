import { Link } from 'react-router'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useFleetSummary } from '@/features/fleet/hooks/useFleetData'
import { ErrorState } from '@/shared/ui/Feedback'
import { rowClass } from '@/shared/ui/field'
import { StatusDot } from '@/shared/ui/StatusDot'
import type { FleetSummaryResponse, VehicleStatus } from '@/shared/types/contracts'

const statuses: VehicleStatus[] = ['active', 'idle', 'charging', 'offline', 'fault']

const barPaint: Record<VehicleStatus, string> = {
  active: 'bg-live',
  idle: 'bg-idle',
  charging: 'bg-charge',
  offline: 'border-2 border-lamp',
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
    <div aria-busy={summary.isPending}>
      <p className="text-[15px] text-muted-foreground">{tenantName}</p>
      <h2 className="mt-1.5 max-w-[16ch] text-[2rem] leading-[1.12] font-semibold tracking-[-0.025em] text-balance">
        {summary.data ? headline(summary.data) : 'Checking the fleet'}
      </h2>
      {summary.data && summary.data.total > 0 && (
        <div className="mt-6 flex h-2 gap-1" aria-hidden="true">
          {statuses.map(
            (status) =>
              summary.data[status] > 0 && (
                <span
                  key={status}
                  className={`min-w-2 rounded-full transition-[flex-grow] duration-500 ${barPaint[status]}`}
                  style={{ flexGrow: summary.data[status] }}
                />
              ),
          )}
        </div>
      )}
      <ul className="-mx-2 mt-3 grid min-h-6 grid-cols-[repeat(3,auto)] justify-start gap-x-2 gap-y-0.5 text-[15px] text-muted-foreground">
        {summary.data &&
          statuses.map((status) => (
            <li key={status}>
              <Link
                viewTransition
                to={`/vehicles?status=${status}`}
                className={`flex h-9 items-center gap-2 rounded-lg px-2 ${rowClass}`}
              >
                <StatusDot status={status} />
                <span>
                  <strong className="font-semibold text-foreground tabular-nums">
                    {summary.data[status].toLocaleString()}
                  </strong>{' '}
                  {status}
                </span>
              </Link>
            </li>
          ))}
      </ul>
    </div>
  )
}
