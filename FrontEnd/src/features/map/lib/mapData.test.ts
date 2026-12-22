import { describe, expect, it } from 'vitest'
import { mergeVehicles } from '@/features/map/lib/mapData'
import type { TelemetryVehicle, VehicleResponse } from '@/shared/types/contracts'

const known = (ts: string, extra = {}) =>
  ({
    id: 'a',
    status: 'idle',
    retiredAt: null,
    latestState: { ts, lat: 30, lon: 31, battery: 50 },
    ...extra,
  }) as VehicleResponse
const live = (ts: string) =>
  ({ vehicleId: 'a', ts, lat: 40, lon: 41, status: 'active', batteryPct: 49 }) as TelemetryVehicle

describe('merging REST and live vehicles', () => {
  it('prefers the newer reading and the live one on a tie', () => {
    const early = '2026-12-22T10:00:00Z'
    const late = '2026-12-22T10:05:00Z'
    expect(mergeVehicles([known(early)], { a: live(late) })[0].status).toBe('active')
    expect(mergeVehicles([known(early)], { a: live(early) })[0].status).toBe('active')
    expect(mergeVehicles([known(late)], { a: live(early) })[0].status).toBe('idle')
  })

  it('leaves out retired vehicles and shows live ones the list has not loaded', () => {
    const ts = '2026-12-22T10:00:00Z'
    expect(mergeVehicles([known(ts, { retiredAt: ts })], { a: live(ts) })).toEqual([])
    expect(mergeVehicles([], { a: live(ts) })).toHaveLength(1)
  })
})
