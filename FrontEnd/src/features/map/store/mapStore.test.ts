import { beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from '@/features/map/store/mapStore'
import type { TelemetryVehicle } from '@/shared/types/contracts'

function vehicle(seq: number): TelemetryVehicle {
  return {
    vehicleId: '8d1175b1-3a92-4638-9a4e-17ab553c7f9d',
    ts: '2026-12-15T18:00:00Z',
    seq,
    lat: 30,
    lon: 31,
    headingDeg: null,
    speedKmh: null,
    batteryPct: 80,
    status: 'active',
  }
}

describe('map store', () => {
  beforeEach(() => useMapStore.getState().clearMap())

  it('rejects stale sequence updates', () => {
    const viewport = useMapStore.getState().setViewport({
      west: 30,
      south: 29,
      east: 32,
      north: 31,
      zoom: 8,
    })
    useMapStore.getState().applyMessage({
      type: 'snapshot',
      viewportVersion: viewport.viewportVersion,
      vehicles: [vehicle(5)],
      clusters: null,
    })
    useMapStore.getState().applyMessage({
      type: 'delta',
      viewportVersion: viewport.viewportVersion,
      vehicles: [vehicle(4)],
      clusters: null,
    })

    expect(useMapStore.getState().vehicles[vehicle(0).vehicleId].seq).toBe(5)
  })

  it('drops responses for an older viewport version', () => {
    const viewport = useMapStore.getState().setViewport({
      west: 30,
      south: 29,
      east: 32,
      north: 31,
      zoom: 8,
    })
    useMapStore.getState().setViewport({
      west: 31,
      south: 29,
      east: 33,
      north: 31,
      zoom: 9,
    })

    expect(
      useMapStore.getState().applyMessage({
        type: 'snapshot',
        viewportVersion: viewport.viewportVersion,
        vehicles: [vehicle(5)],
        clusters: null,
      }),
    ).toBe(false)
    expect(useMapStore.getState().vehicles).toEqual({})
  })

  it('keeps the last rendered vehicles while a new viewport is loading', () => {
    const viewport = useMapStore.getState().setViewport({
      west: 30,
      south: 29,
      east: 32,
      north: 31,
      zoom: 8,
    })
    useMapStore.getState().applyMessage({
      type: 'snapshot',
      viewportVersion: viewport.viewportVersion,
      vehicles: [vehicle(5)],
      clusters: null,
    })

    useMapStore.getState().setViewport({
      west: 31,
      south: 29,
      east: 33,
      north: 31,
      zoom: 9,
    })

    expect(useMapStore.getState().vehicles[vehicle(0).vehicleId].seq).toBe(5)
  })

  it('keeps the counts when a vehicle update arrives while zoomed out', () => {
    const { setViewport, applyMessage } = useMapStore.getState()
    const { viewportVersion } = setViewport({ west: 30, south: 29, east: 32, north: 31, zoom: 8 })
    applyMessage({ type: 'clusters', viewportVersion, vehicles: null, clusters: { '1:1': 4 } })
    applyMessage({ type: 'delta', viewportVersion, vehicles: [vehicle(5)], clusters: null })
    expect(useMapStore.getState()).toMatchObject({ dataMode: 'clusters', clusters: { '1:1': 4 } })
  })
})
