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

/** Every word has to appear in the reference, type, status or district, in any order. */
export function matchesSearch(
  { externalRef, kind, status }: Pick<VehicleResponse, 'externalRef' | 'kind' | 'status'>,
  district: string,
  search: string,
) {
  const text = `${externalRef} ${kindNames[kind]} ${status} ${district}`.toLowerCase()
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word))
}
