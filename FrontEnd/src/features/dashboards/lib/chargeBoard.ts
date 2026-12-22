import type { DistrictResponse, VehicleResponse } from '@/shared/types/contracts'

/** Matches the backend default for `app.alerts.battery-threshold`. */
export const RESERVE_PCT = 20
/** Beyond this a row shows only its lowest-charged vehicles, which are the ones to act on. */
export const ROW_LIMIT = 150
/** Narrow tracks stack much deeper, so phones get a shorter list. */
export const NARROW_ROW_LIMIT = 60

export type BoardVehicle = VehicleResponse & { battery: number }
export type BoardRow = {
  id: string
  name: string
  vehicles: BoardVehicle[]
  hiddenCount: number
  noReadingCount: number
}

export function buildRows(
  districts: DistrictResponse[],
  vehicles: VehicleResponse[],
  limit = ROW_LIMIT,
): BoardRow[] {
  const names = new Map(districts.map((district) => [district.id, district.name]))
  const groups = new Map<string, VehicleResponse[]>(districts.map(({ id }) => [id, []]))
  const homeless: VehicleResponse[] = []
  for (const vehicle of vehicles) {
    if (vehicle.retiredAt) continue
    const group = vehicle.homeDistrictId ? groups.get(vehicle.homeDistrictId) : undefined
    ;(group ?? homeless).push(vehicle)
  }

  const rows = [...groups].map(([id, members]) => toRow(id, names.get(id) ?? '', members, limit))
  rows.sort((left, right) => left.name.localeCompare(right.name))
  if (homeless.length) rows.push(toRow('none', 'No district', homeless, limit))
  return rows
}

function toRow(id: string, name: string, members: VehicleResponse[], limit: number): BoardRow {
  const read = members
    .flatMap((vehicle) =>
      vehicle.latestState?.battery == null
        ? []
        : [{ ...vehicle, battery: vehicle.latestState.battery }],
    )
    .sort((left, right) => left.battery - right.battery)
  return {
    id,
    name,
    vehicles: read.slice(0, limit),
    hiddenCount: Math.max(0, read.length - limit),
    noReadingCount: members.length - read.length,
  }
}

/** Gives each vehicle the first lane where it clears its left neighbour by `gap` pixels. */
export function assignLanes(batteries: number[], trackWidth: number, gap: number): number[] {
  const lastX: number[] = []
  return batteries.map((battery) => {
    const x = (battery / 100) * trackWidth
    let lane = lastX.findIndex((previous) => x - previous >= gap)
    if (lane < 0) lane = lastX.length
    lastX[lane] = x
    return lane
  })
}
