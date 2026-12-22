import { Link } from 'react-router'
import { alertAge, alertLink, alertTitle, severityPaint } from '@/features/alerts/lib/alertText'
import { AlertIcon } from '@/features/alerts/components/AlertIcon'
import { useDistricts, useVehicleKinds } from '@/features/fleet/hooks/useFleetData'
import { shortRef } from '@/features/fleet/lib/labels'
import type { AlertResponse } from '@/shared/types/contracts'
import { rowClass } from '@/shared/ui/field'

/** Compact alert list; each row opens the vehicle or district it is about. */
export function AlertRows({ alerts }: { alerts: AlertResponse[] }) {
  const vehicles = useVehicleKinds()
  const districts = useDistricts()

  function subject(alert: AlertResponse) {
    const vehicle = vehicles.data?.find(({ id }) => id === alert.vehicleId)
    if (vehicle) return shortRef(vehicle.externalRef)
    return districts.data?.find(({ id }) => id === alert.districtId)?.name
  }

  return (
    <ul className="px-2 py-1">
      {alerts.map((alert) => (
        <li key={alert.id}>
          <Link
            viewTransition
            to={alertLink(alert)}
            className={`-mx-2 flex gap-3 rounded-lg px-2 py-2.5 ${rowClass}`}
          >
            <AlertIcon alert={alert} />
            <span className="min-w-0">
              <span className="block text-[15px] leading-snug font-medium">
                {alertTitle(alert)}
              </span>
              <span className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted-foreground">
                <span className={`font-medium capitalize ${severityPaint[alert.severity]}`}>
                  {alert.severity}
                </span>
                {subject(alert) && <span className="text-foreground">{subject(alert)}</span>}
                {alertAge(alert)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
