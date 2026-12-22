import { Link } from 'react-router'
import { alertAge, alertLink, alertTitle, severityPaint } from '@/features/alerts/lib/alertText'
import { useDistricts, useVehicleKinds } from '@/features/fleet/hooks/useFleetData'
import { shortRef } from '@/features/fleet/lib/labels'
import type { AlertResponse } from '@/shared/types/contracts'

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
    <ul>
      {alerts.map((alert) => (
        <li key={alert.id} className="border-b border-border">
          <Link
            to={alertLink(alert)}
            className="block py-3 outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <span className="block text-[15px] leading-snug font-medium">{alertTitle(alert)}</span>
            <span className="mt-1 flex gap-3 text-[13px] text-muted-foreground">
              <span className={`font-medium capitalize ${severityPaint[alert.severity]}`}>
                {alert.severity}
              </span>
              {subject(alert) && <span className="text-foreground">{subject(alert)}</span>}
              {alertAge(alert)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
