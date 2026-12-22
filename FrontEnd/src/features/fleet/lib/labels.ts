import type { DistrictResponse, VehicleResponse } from '@/shared/types/contracts'

export const kindNames: Record<VehicleResponse['kind'], string> = {
  drone: 'Drone',
  scooter: 'Scooter',
  ev_charger: 'EV charger',
}

/** `FMC-DEMO-N-DR-001` reads as `DR-001` where space is tight; the full reference stays in labels. */
export function shortRef(externalRef: string): string {
  const parts = externalRef.split('-')
  return parts.length > 2 ? parts.slice(-2).join('-') : externalRef
}

export function districtOptions(districts: DistrictResponse[] = []) {
  return [
    { value: '', label: 'All districts' },
    ...districts.map(({ id, name }) => ({ value: id, label: name })),
  ]
}
