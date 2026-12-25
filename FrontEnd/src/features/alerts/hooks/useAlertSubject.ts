import { useDistricts, useVehicleKinds } from '@/features/fleet/hooks/useFleetData'
import { shortRef } from '@/features/fleet/lib/labels'
import type { AlertResponse } from '@/shared/types/contracts'

/** Finds the vehicle or district an alert is about, and a name for it. */
export function useAlertSubject() {
  const vehicles = useVehicleKinds()
  const districts = useDistricts()
  return (alert: AlertResponse) => {
    const vehicle = vehicles.data?.find(({ id }) => id === alert.vehicleId)
    const areaId = alert.districtId ?? vehicle?.homeDistrictId
    const district = districts.data?.find(({ id }) => id === areaId)
    const name = alert.vehicleId
      ? vehicle && shortRef(vehicle.externalRef)
      : (district?.name ?? undefined)
    return { vehicle, district, name: name ?? (alert.vehicleId ? 'Vehicle' : 'District') }
  }
}
