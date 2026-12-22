import type * as maplibregl from 'maplibre-gl'
import type {
  DistrictResponse,
  TelemetryVehicle,
  VehicleResponse,
  VehicleStatus,
} from '@/shared/types/contracts'

export type MapVehicle = {
  id: string
  /** Missing when the live socket reports a vehicle the vehicle list has not loaded yet. */
  record?: VehicleResponse
  lon: number
  lat: number
  status: VehicleStatus
  battery: number | null
  speed: number | null
  ts: string | null
}

/** Last known positions from REST, replaced per vehicle by a live reading that is at least as new. */
export function mergeVehicles(
  known: VehicleResponse[],
  live: Record<string, TelemetryVehicle>,
): MapVehicle[] {
  const merged = new Map<string, MapVehicle>()
  for (const record of known) {
    const { id, retiredAt, status, latestState: state } = record
    if (retiredAt) continue
    const update = live[id]
    if (update && !(state?.ts && Date.parse(state.ts) > Date.parse(update.ts))) {
      merged.set(id, fromLive(update, record))
    } else if (state?.lat != null && state.lon != null) {
      merged.set(id, {
        id,
        record,
        lon: state.lon,
        lat: state.lat,
        status,
        battery: state.battery ?? null,
        speed: state.speed ?? null,
        ts: state.ts ?? null,
      })
    }
  }
  const listed = new Set(known.map((vehicle) => vehicle.id))
  for (const update of Object.values(live))
    if (!listed.has(update.vehicleId)) merged.set(update.vehicleId, fromLive(update))
  return [...merged.values()]
}

function fromLive(update: TelemetryVehicle, record?: VehicleResponse): MapVehicle {
  return {
    id: update.vehicleId,
    record,
    lon: update.lon,
    lat: update.lat,
    status: update.status,
    battery: update.batteryPct,
    speed: update.speedKmh,
    ts: update.ts,
  }
}

export function clustersGeoJson(clusters: Record<string, number>, zoom: number) {
  const n = 2 ** zoom
  return {
    type: 'FeatureCollection' as const,
    features: Object.entries(clusters).flatMap(([tile, count]) => {
      const [x, y] = tile.split(':').map(Number)
      if (!Number.isInteger(x) || !Number.isInteger(y)) return []
      const longitude = ((x + 0.5) / n) * 360 - 180
      const latitude = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / n))) * 180) / Math.PI
      return [
        {
          type: 'Feature' as const,
          id: tile,
          geometry: { type: 'Point' as const, coordinates: [longitude, latitude] },
          properties: { count },
        },
      ]
    }),
  }
}

export function districtsGeoJson(districts: DistrictResponse[], outages: Set<string>) {
  return {
    type: 'FeatureCollection' as const,
    features: districts.map((district) => ({
      type: 'Feature' as const,
      id: district.id,
      geometry: district.boundary,
      properties: { name: district.name, active: outages.has(district.id) ? 1 : 0 },
    })),
  }
}

export function sendViewportForMap(
  map: maplibregl.Map,
  send: (viewport: {
    west: number
    south: number
    east: number
    north: number
    zoom: number
  }) => void,
) {
  const bounds = map.getBounds()
  send({
    west: bounds.getWest(),
    south: bounds.getSouth(),
    east: bounds.getEast(),
    north: bounds.getNorth(),
    zoom: Math.max(0, Math.min(22, Math.floor(map.getZoom()))),
  })
}
