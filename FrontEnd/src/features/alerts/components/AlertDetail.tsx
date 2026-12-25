import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAlertSubject } from '@/features/alerts/hooks/useAlertSubject'
import { alertAge, alertTitle, severityPaint } from '@/features/alerts/lib/alertText'
import { BatteryLevel } from '@/features/fleet/components/BatteryLevel'
import { VehicleBadge } from '@/features/fleet/components/VehicleBadge'
import { kindNames } from '@/features/fleet/lib/labels'
import { capitalize, formatDateTime, formatElapsed } from '@/shared/lib/format'
import type { AlertResponse } from '@/shared/types/contracts'
import { textButtonClass } from '@/shared/ui/field'

export function AlertDetail({
  alert,
  onAcknowledge,
  onResolve,
}: {
  alert: AlertResponse
  /** Left out for people who may only look. */
  onAcknowledge?: () => void
  onResolve?: () => void
}) {
  const { vehicle, district, name } = useAlertSubject()(alert)
  const facts: [string, ReactNode][] = [
    [
      'Severity',
      <span className={`capitalize ${severityPaint[alert.severity]}`}>{alert.severity}</span>,
    ],
    ['Opened', formatDateTime(alert.openedAt)],
  ]
  if (alert.acknowledgedAt) facts.push(['Acknowledged', formatDateTime(alert.acknowledgedAt)])
  if (alert.resolvedAt) facts.push(['Resolved', formatDateTime(alert.resolvedAt)])
  if (vehicle) {
    facts.push(['Vehicle now', capitalize(vehicle.status)])
    facts.push(['Battery now', <BatteryLevel value={vehicle.latestState?.battery} />])
    facts.push([
      'Last report',
      vehicle.latestState?.ts ? `${formatElapsed(vehicle.latestState.ts)} ago` : 'None yet',
    ])
  }
  if (district) facts.push(['District', district.name])

  return (
    <div>
      {/* Below xl this unfolds under a row that already says who and what. */}
      <div className="hidden items-center gap-4 xl:flex">
        {vehicle && (
          <VehicleBadge kind={vehicle.kind} status={vehicle.status} className="size-11" />
        )}
        <div className="min-w-0">
          <h3 className="text-xl leading-tight font-medium">
            {vehicle ? `${kindNames[vehicle.kind]} ${name}` : name}
          </h3>
          <p className="mt-1 text-[15px] text-muted-foreground">{alertTitle(alert)}</p>
        </div>
      </div>
      <dl className="grid xl:mt-5 grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[13px] text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-[15px]">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        {onResolve && <Button onClick={onResolve}>Resolve</Button>}
        {onAcknowledge && (
          <Button variant="outline" onClick={onAcknowledge}>
            Acknowledge
          </Button>
        )}
        {alert.vehicleId && (
          <Link
            viewTransition
            to={`/vehicles/${alert.vehicleId}`}
            className={`${textButtonClass} px-1`}
          >
            Open vehicle
          </Link>
        )}
        {district && (
          <Link
            viewTransition
            to={`/map?district=${district.id}`}
            className={`${textButtonClass} px-1`}
          >
            Open on the live map
          </Link>
        )}
        <span className="ml-auto hidden text-[13px] text-muted-foreground xl:inline">
          {alertAge(alert)}
        </span>
      </div>
    </div>
  )
}
