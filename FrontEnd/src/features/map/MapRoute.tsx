import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Link } from 'react-router'
import {
  Activity,
  Battery,
  ChevronRight,
  Clock3,
  Crosshair,
  Gauge,
  Layers3,
  LocateFixed,
  MapPin,
  Navigation,
  Radio,
  RotateCcw,
  Siren,
  SlidersHorizontal,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useAlerts } from '@/features/alerts/hooks/useAlerts'
import {
  useDistricts,
  useDistrictVehicles,
  useRestoreVehicleActive,
  useVehicleKinds,
} from '@/features/fleet/hooks/useFleetData'
import { useMapSocket } from '@/features/realtime/mapSocketContext'
import { useTriggerOutage } from '@/features/map/hooks/useScenario'
import { useRealtimeStore } from '@/features/realtime/store/realtimeStore'
import { useMapStore } from '@/features/map/store/mapStore'
import { resolveMissingBasemapImages } from '@/features/map/lib/basemapImages'
import { ApiError } from '@/shared/api/http'
import { ConfirmDialog } from '@/shared/ui/Feedback'
import { useToast } from '@/shared/ui/useToast'
import type { DistrictResponse, TelemetryVehicle, VehicleStatus } from '@/shared/types/contracts'

maplibregl.setWorkerUrl(mapWorkerUrl)

const styleUrl = import.meta.env.VITE_MAP_STYLE_URL?.trim()
const hasWebGL2 =
  typeof document !== 'undefined' && Boolean(document.createElement('canvas').getContext('webgl2'))
const missingStyleMessage = 'Set VITE_MAP_STYLE_URL in FrontEnd/.env to load the vector basemap.'
const missingWebGLMessage =
  'This browser or device does not support WebGL2, so the live map cannot be displayed.'
const emptyCollection = {
  type: 'FeatureCollection' as const,
  features: [] as Array<{
    type: 'Feature'
    id: string | number
    geometry: { type: 'Point'; coordinates: [number, number] }
    properties: Record<string, string | number>
  }>,
}
const vehicleColors: Record<VehicleStatus, string> = {
  active: '#4ade80',
  idle: '#a8b3c7',
  charging: '#38bdf8',
  offline: '#fbbf24',
  fault: '#fb7185',
}

function districtGeoJson(districts: DistrictResponse[] = [], activeDistrictIds: Set<string>) {
  return {
    type: 'FeatureCollection' as const,
    features: districts.map((district) => ({
      type: 'Feature' as const,
      id: district.id,
      geometry: district.boundary,
      properties: {
        id: district.id,
        name: district.name,
        active: activeDistrictIds.has(district.id) ? 1 : 0,
      },
    })),
  }
}

function districtBounds(district: DistrictResponse) {
  const bounds = new maplibregl.LngLatBounds()
  for (const ring of district.boundary.coordinates) {
    for (const [longitude, latitude] of ring) bounds.extend([longitude, latitude])
  }
  return bounds
}

function filterVehicles(
  vehicles: TelemetryVehicle[],
  statusFilter: VehicleStatus | 'all',
  districtVehicleIds: Set<string> | null,
) {
  return vehicles.filter((vehicle) => {
    if (statusFilter !== 'all' && vehicle.status !== statusFilter) return false
    return districtVehicleIds === null || districtVehicleIds.has(vehicle.vehicleId)
  })
}

function tileCenter(key: string, zoom: number): [number, number] | null {
  const [xText, yText] = key.split(':')
  const x = Number(xText)
  const y = Number(yText)
  if (!Number.isInteger(x) || !Number.isInteger(y)) return null
  const n = 2 ** zoom
  const longitude = ((x + 0.5) / n) * 360 - 180
  const latitude = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / n))) * 180) / Math.PI
  return [longitude, latitude]
}

function toVehicleCollection(
  vehicles: TelemetryVehicle[],
  selectedId: string | null,
  vehicleKinds: Map<string, 'drone' | 'scooter' | 'ev_charger'>,
) {
  return {
    type: 'FeatureCollection' as const,
    features: vehicles.map((vehicle) => ({
      type: 'Feature' as const,
      id: vehicle.vehicleId,
      geometry: {
        type: 'Point' as const,
        coordinates: [vehicle.lon, vehicle.lat] as [number, number],
      },
      properties: {
        vehicleId: vehicle.vehicleId,
        status: vehicle.status,
        kind: vehicleKinds.get(vehicle.vehicleId) ?? 'drone',
        selected: vehicle.vehicleId === selectedId ? 1 : 0,
      },
    })),
  }
}

type VehicleKind = 'drone' | 'scooter' | 'ev_charger'

function vehicleIcon(kind: VehicleKind, statusColor: string) {
  const size = 48
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return null
  context.clearRect(0, 0, size, size)
  context.strokeStyle = '#f8fafc'
  context.fillStyle = statusColor
  context.lineWidth = 3
  context.lineCap = 'round'
  context.lineJoin = 'round'

  if (kind === 'drone') {
    context.beginPath()
    context.moveTo(14, 15)
    context.lineTo(34, 15)
    context.moveTo(24, 15)
    context.lineTo(24, 33)
    context.moveTo(14, 15)
    context.lineTo(19, 25)
    context.moveTo(34, 15)
    context.lineTo(29, 25)
    context.stroke()
    context.fillRect(9, 10, 10, 10)
    context.fillRect(29, 10, 10, 10)
    context.fillRect(19, 23, 10, 10)
  } else if (kind === 'scooter') {
    context.beginPath()
    context.arc(14, 34, 6, 0, Math.PI * 2)
    context.arc(34, 34, 6, 0, Math.PI * 2)
    context.moveTo(14, 34)
    context.lineTo(22, 18)
    context.lineTo(34, 34)
    context.moveTo(22, 18)
    context.lineTo(30, 18)
    context.lineTo(34, 29)
    context.stroke()
  } else {
    context.beginPath()
    context.roundRect(13, 8, 22, 32, 5)
    context.moveTo(20, 17)
    context.lineTo(28, 17)
    context.lineTo(24, 24)
    context.lineTo(30, 24)
    context.lineTo(20, 35)
    context.lineTo(23, 27)
    context.lineTo(18, 27)
    context.closePath()
    context.stroke()
  }

  return context.getImageData(0, 0, size, size)
}

function toClusterCollection(clusters: Record<string, number>, zoom: number) {
  return {
    type: 'FeatureCollection' as const,
    features: Object.entries(clusters).flatMap(([key, count]) => {
      const center = tileCenter(key, zoom)
      return center
        ? [
            {
              type: 'Feature' as const,
              id: key,
              geometry: { type: 'Point' as const, coordinates: center },
              properties: { count },
            },
          ]
        : []
    }),
  }
}

function sendViewportFromMap(
  map: maplibregl.Map,
  sendViewport: (value: {
    west: number
    south: number
    east: number
    north: number
    zoom: number
  }) => void,
) {
  const bounds = map.getBounds()
  sendViewport({
    west: bounds.getWest(),
    south: bounds.getSouth(),
    east: bounds.getEast(),
    north: bounds.getNorth(),
    zoom: Math.max(0, Math.min(22, Math.floor(map.getZoom()))),
  })
}

export default function MapRoute() {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const syncMapDataRef = useRef<(() => void) | null>(null)
  const [mapError, setMapError] = useState(
    !styleUrl ? missingStyleMessage : !hasWebGL2 ? missingWebGLMessage : '',
  )
  const [statusFilter, setStatusFilter] = useState<VehicleStatus | 'all'>('all')
  const [districtFilter, setDistrictFilter] = useState(
    () => new URLSearchParams(window.location.search).get('district') ?? 'all',
  )
  const [outageDuration, setOutageDuration] = useState(120)
  const [confirmOutage, setConfirmOutage] = useState(false)
  const [outageError, setOutageError] = useState('')
  const [confirmRestore, setConfirmRestore] = useState(false)
  const [restoreError, setRestoreError] = useState('')
  const { sendViewport } = useMapSocket()
  const districts = useDistricts()
  const vehicleKindsQuery = useVehicleKinds()
  const districtVehicles = useDistrictVehicles(districtFilter === 'all' ? null : districtFilter)
  const alerts = useAlerts({ limit: 100 })
  const triggerOutage = useTriggerOutage()
  const restoreVehicle = useRestoreVehicleActive()
  const toast = useToast()
  const dataMode = useMapStore((state) => state.dataMode)
  const selectedId = useMapStore((state) => state.selectedVehicleId)
  const setSelected = useMapStore((state) => state.setSelectedVehicle)
  const selectedVehicle = useMapStore((state) =>
    state.selectedVehicleId ? state.vehicles[state.selectedVehicleId] : undefined,
  )
  const lastError = useMapStore((state) => state.lastError)
  const clearError = useMapStore((state) => state.setLastError)
  const mapStatus = useRealtimeStore((state) => state.mapStatus)
  const role = useAuthStore((state) => state.user?.role)
  const [visibleUnitCount, setVisibleUnitCount] = useState(0)
  const activeDistrictIds = useMemo(
    () =>
      new Set(
        alerts.data?.items
          .filter(
            (alert) =>
              alert.kind === 'district_outage' &&
              alert.districtId &&
              (alert.status === 'open' || alert.status === 'acknowledged'),
          )
          .map((alert) => alert.districtId as string) ?? [],
      ),
    [alerts.data?.items],
  )
  const activeDistrictIdsRef = useRef(activeDistrictIds)

  useEffect(() => {
    activeDistrictIdsRef.current = activeDistrictIds
  }, [activeDistrictIds])
  const selectedDistrict = districts.data?.items.find((district) => district.id === districtFilter)
  const districtVehicleIds = useMemo(
    () =>
      districtFilter === 'all'
        ? null
        : new Set(districtVehicles.data?.map((vehicle) => vehicle.id) ?? []),
    [districtFilter, districtVehicles.data],
  )
  const vehicleKinds = useMemo(
    () =>
      new Map((vehicleKindsQuery.data ?? []).map((vehicle) => [vehicle.id, vehicle.kind] as const)),
    [vehicleKindsQuery.data],
  )
  const filtersRef = useRef({
    statusFilter,
    districtFilter,
    districts: districts.data?.items ?? [],
    selectedId,
    activeDistrictIds,
    districtVehicleIds,
    vehicleKinds,
  })

  useEffect(() => {
    filtersRef.current = {
      statusFilter,
      districtFilter,
      districts: districts.data?.items ?? [],
      selectedId,
      activeDistrictIds,
      districtVehicleIds,
      vehicleKinds,
    }
    syncMapDataRef.current?.()
  }, [
    statusFilter,
    districtFilter,
    districts.data?.items,
    selectedId,
    activeDistrictIds,
    districtVehicleIds,
    vehicleKinds,
  ])

  useEffect(() => {
    const interval = window.setInterval(() => {
      const state = useMapStore.getState()
      const count =
        state.dataMode === 'clusters'
          ? districtVehicleIds === null
            ? Object.values(state.clusters).reduce((sum, value) => sum + value, 0)
            : (districtVehicles.data?.length ?? 0)
          : filterVehicles(Object.values(state.vehicles), statusFilter, districtVehicleIds).length
      setVisibleUnitCount((current) => (current === count ? current : count))
    }, 1000)
    return () => window.clearInterval(interval)
  }, [statusFilter, districtVehicleIds, districtVehicles.data?.length])

  useEffect(() => {
    if (!container.current) return
    if (!styleUrl || !hasWebGL2) return
    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: container.current,
        style: styleUrl,
        center: [31.2357, 30.0444],
        zoom: 5.5,
      })
      resolveMissingBasemapImages(map)
    } catch {
      window.setTimeout(
        () =>
          setMapError('The map could not start. Check the style URL and browser WebGL support.'),
        0,
      )
      return
    }
    mapRef.current = map
    let styleLoaded = false
    let frameId: number | null = null
    let lastDistrictSignature = ''
    let lastVehicleSignature = ''
    let lastClusterSignature = ''
    const syncMapData = () => {
      if (!styleLoaded || frameId !== null) return
      frameId = window.requestAnimationFrame(() => {
        frameId = null
        const state = useMapStore.getState()
        const filters = filtersRef.current
        const vehiclesSource = map.getSource('fleet-vehicles') as
          maplibregl.GeoJSONSource | undefined
        const clustersSource = map.getSource('fleet-clusters') as
          maplibregl.GeoJSONSource | undefined
        const districtsSource = map.getSource('fleet-districts') as
          maplibregl.GeoJSONSource | undefined
        if (vehiclesSource) {
          const filtered =
            state.dataMode === 'vehicles'
              ? filterVehicles(
                  Object.values(state.vehicles),
                  filters.statusFilter,
                  filters.districtVehicleIds,
                )
              : []
          const vehicleSignature = JSON.stringify({
            vehicles: filtered.map((vehicle) => [
              vehicle.vehicleId,
              vehicle.seq,
              vehicle.status,
              vehicle.lat,
              vehicle.lon,
            ]),
            selectedId: filters.selectedId,
            kinds: filtered.map((vehicle) => [
              vehicle.vehicleId,
              filters.vehicleKinds.get(vehicle.vehicleId) ?? 'drone',
            ]),
          })
          if (vehicleSignature !== lastVehicleSignature) {
            vehiclesSource.setData(
              toVehicleCollection(filtered, filters.selectedId, filters.vehicleKinds),
            )
            lastVehicleSignature = vehicleSignature
          }
        }
        if (clustersSource) {
          const clusterCollection =
            state.dataMode === 'clusters' && filters.districtVehicleIds === null
              ? toClusterCollection(state.clusters, state.viewport?.zoom ?? 0)
              : emptyCollection
          const clusterSignature = JSON.stringify(clusterCollection)
          if (clusterSignature !== lastClusterSignature) {
            clustersSource.setData(clusterCollection)
            lastClusterSignature = clusterSignature
          }
        }
        const districtSignature = JSON.stringify({
          districts: filters.districts.map((district) => district.id),
          active: [...filters.activeDistrictIds],
        })
        if (districtsSource && lastDistrictSignature !== districtSignature) {
          districtsSource.setData(districtGeoJson(filters.districts, filters.activeDistrictIds))
          lastDistrictSignature = districtSignature
        }
      })
    }
    syncMapDataRef.current = syncMapData
    const unsubscribeMapStore = useMapStore.subscribe(syncMapData)
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right')
    map.on('load', () => {
      styleLoaded = true
      const statusColors = [
        vehicleColors.active,
        vehicleColors.idle,
        vehicleColors.charging,
        vehicleColors.offline,
        vehicleColors.fault,
      ]
      for (const kind of ['drone', 'scooter', 'ev_charger'] as const) {
        for (const [index, color] of statusColors.entries()) {
          const image = vehicleIcon(kind, color)
          if (image) map.addImage(`${kind}-${index}`, image)
        }
      }
      map.addSource('fleet-vehicles', { type: 'geojson', data: emptyCollection })
      map.addLayer({
        id: 'fleet-vehicle-halos',
        type: 'circle',
        source: 'fleet-vehicles',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'selected'], 1], 16, 11],
          'circle-color': [
            'match',
            ['get', 'status'],
            'active',
            vehicleColors.active,
            'idle',
            vehicleColors.idle,
            'charging',
            vehicleColors.charging,
            'offline',
            vehicleColors.offline,
            'fault',
            vehicleColors.fault,
            '#a8b3c7',
          ],
          'circle-opacity': ['case', ['==', ['get', 'selected'], 1], 0.22, 0.12],
          'circle-blur': 0.55,
        },
      })
      map.addLayer({
        id: 'fleet-vehicle-circles',
        type: 'circle',
        source: 'fleet-vehicles',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'selected'], 1], 8, 5],
          'circle-color': [
            'match',
            ['get', 'status'],
            'active',
            vehicleColors.active,
            'idle',
            vehicleColors.idle,
            'charging',
            vehicleColors.charging,
            'offline',
            vehicleColors.offline,
            'fault',
            vehicleColors.fault,
            '#a8b3c7',
          ],
          'circle-stroke-color': ['case', ['==', ['get', 'selected'], 1], '#ffffff', '#07111f'],
          'circle-stroke-width': ['case', ['==', ['get', 'selected'], 1], 3, 2],
        },
      })
      map.addLayer({
        id: 'fleet-vehicle-icons',
        type: 'symbol',
        source: 'fleet-vehicles',
        layout: {
          'icon-image': [
            'concat',
            ['get', 'kind'],
            '-',
            [
              'match',
              ['get', 'status'],
              'active',
              '0',
              'idle',
              '1',
              'charging',
              '2',
              'offline',
              '3',
              'fault',
              '4',
              '0',
            ],
          ],
          'icon-size': ['case', ['==', ['get', 'selected'], 1], 0.7, 0.58],
          'icon-allow-overlap': true,
        },
      })
      map.addSource('fleet-clusters', { type: 'geojson', data: emptyCollection })
      map.addLayer({
        id: 'fleet-cluster-halos',
        type: 'circle',
        source: 'fleet-clusters',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 1, 20, 100, 36, 1000, 50],
          'circle-color': '#0ea5e9',
          'circle-opacity': 0.12,
          'circle-blur': 0.65,
        },
      })
      map.addLayer({
        id: 'fleet-cluster-circles',
        type: 'circle',
        source: 'fleet-clusters',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 1, 14, 100, 29, 1000, 42],
          'circle-color': '#0ea5e9',
          'circle-opacity': 0.82,
          'circle-stroke-color': '#e0f2fe',
          'circle-stroke-width': 1.5,
        },
      })
      map.addLayer({
        id: 'fleet-cluster-labels',
        type: 'symbol',
        source: 'fleet-clusters',
        layout: {
          'text-field': ['to-string', ['get', 'count']],
          'text-size': 11,
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#062033' },
      })
      map.addSource('fleet-districts', {
        type: 'geojson',
        data: districtGeoJson([], activeDistrictIdsRef.current),
      })
      map.addLayer({
        id: 'fleet-district-fill',
        type: 'fill',
        source: 'fleet-districts',
        paint: {
          'fill-color': ['case', ['==', ['get', 'active'], 1], '#fb7185', '#22d3ee'],
          'fill-opacity': ['case', ['==', ['get', 'active'], 1], 0.38, 0.24],
          'fill-outline-color': ['case', ['==', ['get', 'active'], 1], '#fecdd3', '#67e8f9'],
        },
      })
      map.addLayer({
        id: 'fleet-district-outline',
        type: 'line',
        source: 'fleet-districts',
        paint: {
          'line-color': ['case', ['==', ['get', 'active'], 1], '#fb7185', '#67e8f9'],
          'line-width': ['case', ['==', ['get', 'active'], 1], 4, 3],
          'line-opacity': 0.9,
        },
      })
      map.on('click', 'fleet-vehicle-circles', (event) => {
        const id = event.features?.[0]?.properties?.vehicleId
        if (typeof id === 'string') setSelected(id)
      })
      map.on('click', 'fleet-vehicle-icons', (event) => {
        const id = event.features?.[0]?.properties?.vehicleId
        if (typeof id === 'string') setSelected(id)
      })
      map.on('mouseenter', 'fleet-vehicle-circles', () => {
        map.getCanvas().style.cursor = 'pointer'
      })
      map.on('mouseleave', 'fleet-vehicle-circles', () => {
        map.getCanvas().style.cursor = ''
      })
      map.on('mouseenter', 'fleet-vehicle-icons', () => {
        map.getCanvas().style.cursor = 'pointer'
      })
      map.on('mouseleave', 'fleet-vehicle-icons', () => {
        map.getCanvas().style.cursor = ''
      })
      map.on('moveend', () => sendViewportFromMap(map, sendViewport))
      map.on('zoomend', () => sendViewportFromMap(map, sendViewport))
      syncMapData()
      sendViewportFromMap(map, sendViewport)
      setMapError('')
    })
    map.on('error', (event) => {
      if (!map.isStyleLoaded())
        setMapError(event.error?.message || 'The map style could not be loaded.')
    })
    return () => {
      styleLoaded = false
      unsubscribeMapStore()
      syncMapDataRef.current = null
      if (frameId !== null) window.cancelAnimationFrame(frameId)
      map.remove()
      mapRef.current = null
    }
  }, [sendViewport, setSelected])

  useEffect(() => {
    if (!selectedVehicle || !mapRef.current) return
    mapRef.current.flyTo({
      center: [selectedVehicle.lon, selectedVehicle.lat],
      zoom: Math.max(mapRef.current.getZoom(), 11),
      duration: 650,
    })
  }, [selectedVehicle])

  useEffect(() => {
    if (!selectedDistrict || !mapRef.current) return
    const bounds = districtBounds(selectedDistrict)
    mapRef.current.jumpTo({
      center: bounds.getCenter(),
      zoom: 14,
    })
    sendViewportFromMap(mapRef.current, sendViewport)
  }, [selectedDistrict, sendViewport])

  const mapConnectionIcon =
    mapStatus === 'live'
      ? Wifi
      : mapStatus === 'reconnecting' || mapStatus === 'connecting' || mapStatus === 'authenticating'
        ? Radio
        : WifiOff
  const MapIcon = mapConnectionIcon

  async function runOutage() {
    if (!selectedDistrict) return
    setOutageError('')
    try {
      const result = await triggerOutage.mutateAsync({
        districtId: selectedDistrict.id,
        durationSeconds: outageDuration,
      })
      setConfirmOutage(false)
      toast({
        kind: 'error',
        title: 'District outage triggered',
        description: `${result.affectedVehicles} vehicles are affected in ${selectedDistrict.name}.`,
      })
    } catch (error) {
      setOutageError(
        error instanceof ApiError
          ? error.message
          : 'The outage scenario could not be started. Try again.',
      )
    }
  }

  async function runRestore() {
    if (!selectedVehicle) return
    setRestoreError('')
    try {
      await restoreVehicle.mutateAsync(selectedVehicle.vehicleId)
      setConfirmRestore(false)
      toast({
        kind: 'success',
        title: 'Vehicle restored',
        description: `${selectedVehicle.vehicleId} is active again.`,
      })
    } catch (error) {
      setRestoreError(
        error instanceof ApiError ? error.message : 'The vehicle could not be restored. Try again.',
      )
    }
  }

  return (
    <section className="mx-auto max-w-[1600px]">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.22em] text-primary uppercase">
            <span className="h-px w-8 bg-primary/70" />
            Live operations
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-[2.5rem]">
            Fleet intelligence map
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Monitor live positions, service areas, and operational risks from one tenant-scoped
            view.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-border/80 bg-card/70 px-3.5 py-2.5 shadow-sm backdrop-blur">
          <span
            className={`relative flex size-2 rounded-full ${
              mapStatus === 'live' ? 'bg-emerald-400' : 'bg-amber-300'
            }`}
          >
            {mapStatus === 'live' && (
              <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-40" />
            )}
          </span>
          <MapIcon
            className={`size-4 ${mapStatus === 'live' ? 'text-emerald-300' : 'text-amber-300'}`}
          />
          <div>
            <p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              Data link
            </p>
            <p className="text-xs font-medium capitalize">{mapStatus}</p>
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/70 bg-card/55 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              Visible units
            </p>
            <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
              <Navigation className="size-4" />
            </div>
          </div>
          <div className="mt-3 flex items-end gap-2">
            <span className="text-3xl font-semibold tracking-tight">
              {districtFilter !== 'all' && districtVehicles.isPending ? '—' : visibleUnitCount}
            </span>
            <span className="mb-1 text-xs text-muted-foreground">
              {dataMode === 'clusters' ? 'clustered' : 'live in view'}
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-border/70 bg-card/55 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              Active area
            </p>
            <div className="grid size-8 place-items-center rounded-lg bg-sky-400/10 text-sky-300">
              <MapPin className="size-4" />
            </div>
          </div>
          <p className="mt-3 truncate text-lg font-semibold">
            {selectedDistrict?.name ?? 'All districts'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {selectedDistrict ? 'District focus enabled' : 'Tenant-wide overview'}
          </p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-card/55 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              Stream health
            </p>
            <div
              className={`grid size-8 place-items-center rounded-lg ${
                mapStatus === 'live'
                  ? 'bg-emerald-400/10 text-emerald-300'
                  : 'bg-amber-300/10 text-amber-300'
              }`}
            >
              <Activity className="size-4" />
            </div>
          </div>
          <p className="mt-3 text-lg font-semibold capitalize">{mapStatus}</p>
          <p className="mt-1 text-xs text-muted-foreground">Telemetry link and map socket</p>
        </div>
      </div>

      {lastError && (
        <div
          role="alert"
          className="mt-4 flex items-start justify-between gap-4 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-3 text-xs text-amber-100"
        >
          <span>{lastError}</span>
          <button
            type="button"
            onClick={() => clearError(null)}
            className="underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative min-h-[520px] overflow-hidden rounded-[1.75rem] border border-border/80 bg-slate-950 shadow-2xl shadow-black/20 sm:min-h-[660px]">
          {/* MapLibre adds `.maplibregl-map { position: relative }` to its container. That unlayered
              rule beats Tailwind's layered `absolute`, so position a wrapper instead. */}
          <div className="absolute inset-0">
            <div ref={container} className="h-full w-full" aria-label="Live fleet map" />
          </div>
          {mapError && (
            <div className="absolute inset-0 z-10 grid place-items-center bg-background/95 p-7 text-center">
              <div className="max-w-md">
                <MapPin className="mx-auto size-8 text-primary" />
                <h3 className="mt-4 text-lg font-semibold">Map unavailable</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{mapError}</p>
                <p className="mt-3 text-xs text-muted-foreground">
                  Vehicle, district, and history pages remain available.
                </p>
              </div>
            </div>
          )}
          {!mapError && (
            <>
              <div className="absolute top-4 left-4 z-10 flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/82 p-1.5 shadow-xl backdrop-blur-xl">
                <button
                  type="button"
                  onClick={() => mapRef.current?.flyTo({ center: [31.2357, 30.0444], zoom: 5.5 })}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                >
                  <LocateFixed className="size-4 text-primary" />
                  Reset view
                </button>
                <span className="h-5 w-px bg-white/10" />
                <div className="flex items-center gap-2 px-2 text-[10px] text-slate-400">
                  <Layers3 className="size-3.5" />
                  {dataMode === 'clusters' ? 'Clusters' : 'Vehicles'}
                </div>
              </div>
              <div className="absolute right-4 bottom-4 z-10 rounded-xl border border-white/10 bg-slate-950/82 px-3 py-2 shadow-xl backdrop-blur-xl">
                <div className="flex items-center gap-3 text-[10px] text-slate-300">
                  {Object.entries(vehicleColors).map(([status, color]) => (
                    <span key={status} className="flex items-center gap-1.5 capitalize">
                      <span
                        className="size-2 rounded-full ring-2 ring-white/10"
                        style={{ backgroundColor: color }}
                      />
                      {status}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <section className="rounded-2xl border border-border/80 bg-card/65 p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                  <SlidersHorizontal className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">View controls</h3>
                  <p className="text-[10px] text-muted-foreground">Filter the live picture</p>
                </div>
              </div>
              {(statusFilter !== 'all' || districtFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all')
                    setDistrictFilter('all')
                  }}
                  className="text-[10px] font-medium text-primary hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            <label className="mt-4 grid gap-2 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Status
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as VehicleStatus | 'all')}
                className="h-11 rounded-xl border border-input bg-background/80 px-3 text-sm font-medium normal-case tracking-normal text-foreground outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
              >
                <option value="all">All statuses</option>
                {Object.keys(vehicleColors).map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 grid gap-2 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              District
              <select
                value={districtFilter}
                onChange={(event) => setDistrictFilter(event.target.value)}
                className="h-11 rounded-xl border border-input bg-background/80 px-3 text-sm font-medium normal-case tracking-normal text-foreground outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
              >
                <option value="all">All districts</option>
                {districts.data?.items.map((district) => (
                  <option key={district.id} value={district.id}>
                    {district.name}
                  </option>
                ))}
              </select>
            </label>
            {districts.isError && (
              <p className="mt-2 text-xs text-amber-300">District overlays are unavailable.</p>
            )}
          </section>

          {role === 'operator' && (
            <section className="relative overflow-hidden rounded-2xl border border-rose-400/20 bg-gradient-to-br from-rose-400/[0.10] via-card/70 to-card/70 p-4 shadow-sm">
              <div className="absolute -top-10 -right-10 size-28 rounded-full bg-rose-400/[0.08] blur-2xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="grid size-8 place-items-center rounded-lg bg-rose-400/12 text-rose-300">
                    <Siren className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">Scenario control</h3>
                    <p className="text-[10px] text-muted-foreground">Operator action</p>
                  </div>
                </div>
                <Zap className="size-4 text-rose-300" />
              </div>
              <label className="relative mt-4 grid gap-2 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Duration
                <select
                  value={outageDuration}
                  onChange={(event) => setOutageDuration(Number(event.target.value))}
                  className="h-10 rounded-xl border border-input bg-background/80 px-3 text-xs font-medium normal-case tracking-normal text-foreground"
                >
                  <option value={60}>1 minute</option>
                  <option value={120}>2 minutes</option>
                  <option value={300}>5 minutes</option>
                  <option value={900}>15 minutes</option>
                </select>
              </label>
              <button
                type="button"
                disabled={!selectedDistrict || triggerOutage.isPending}
                onClick={() => setConfirmOutage(true)}
                className="relative mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300/25 bg-rose-400/12 px-3 py-2.5 text-xs font-semibold text-rose-100 transition hover:border-rose-300/40 hover:bg-rose-400/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Siren className="size-4" />
                {triggerOutage.isPending ? 'Starting outage…' : 'Trigger district outage'}
              </button>
              {!selectedDistrict && (
                <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
                  Select a district boundary above to enable this scenario.
                </p>
              )}
              {outageError && (
                <p role="alert" className="mt-2 text-[10px] leading-4 text-rose-200">
                  {outageError}
                </p>
              )}
            </section>
          )}

          <section className="rounded-2xl border border-border/80 bg-card/65 p-4 shadow-sm">
            {selectedVehicle ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Crosshair className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold">Selected vehicle</h3>
                      <p className="text-[10px] text-muted-foreground">Live telemetry snapshot</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-lg px-2 py-1 text-[10px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    Clear
                  </button>
                </div>
                <div className="mt-4 rounded-xl border border-border/70 bg-background/45 p-3">
                  <p className="truncate font-mono text-xs font-medium text-primary">
                    {selectedVehicle.vehicleId}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-1 text-[10px] font-semibold capitalize">
                    <span
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: vehicleColors[selectedVehicle.status] }}
                    />
                    {selectedVehicle.status}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-border/70 bg-background/35 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <Battery className="size-3.5 text-primary" />
                      Battery
                    </div>
                    <p className="mt-1 text-lg font-semibold">{selectedVehicle.batteryPct}%</p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-background/35 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <Gauge className="size-3.5 text-primary" />
                      Speed
                    </div>
                    <p className="mt-1 text-lg font-semibold">
                      {selectedVehicle.speedKmh == null
                        ? '—'
                        : `${Math.round(selectedVehicle.speedKmh)} km/h`}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Clock3 className="size-3" />
                    {new Date(selectedVehicle.ts).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <span>Seq {selectedVehicle.seq}</span>
                </div>
                {role === 'operator' && selectedVehicle.status === 'fault' && (
                  <button
                    type="button"
                    onClick={() => setConfirmRestore(true)}
                    disabled={restoreVehicle.isPending}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/25 bg-emerald-400/10 px-3 py-2.5 text-xs font-semibold text-emerald-100 transition hover:border-emerald-300/40 hover:bg-emerald-400/15 disabled:opacity-50"
                  >
                    <RotateCcw className="size-4" />
                    {restoreVehicle.isPending ? 'Restoring…' : 'Restore active'}
                  </button>
                )}
                {restoreError && (
                  <p role="alert" className="mt-2 text-[10px] leading-4 text-rose-200">
                    {restoreError}
                  </p>
                )}
                <Link
                  to={`/vehicles/${selectedVehicle.vehicleId}`}
                  className="mt-4 flex items-center justify-between rounded-xl border border-primary/20 bg-primary/[0.06] px-3 py-2.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
                >
                  Open vehicle profile
                  <ChevronRight className="size-4" />
                </Link>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <div className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground">
                    <Crosshair className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">Vehicle inspector</h3>
                    <p className="text-[10px] text-muted-foreground">No vehicle selected</p>
                  </div>
                </div>
                <div className="mt-4 rounded-xl border border-dashed border-border bg-background/25 p-4 text-center">
                  <p className="text-xs leading-5 text-muted-foreground">
                    Select a live vehicle marker to inspect battery, speed, status, and history.
                  </p>
                </div>
              </>
            )}
          </section>
        </aside>
      </div>
      <ConfirmDialog
        open={confirmOutage}
        title={`Trigger outage in ${selectedDistrict?.name ?? 'this district'}?`}
        description={`This marks affected vehicles as faulted for ${outageDuration / 60} minute${
          outageDuration === 60 ? '' : 's'
        }, opens critical alerts, and queues the simulator command. The action is tenant-scoped and cannot be undone from this screen.`}
        confirmLabel={triggerOutage.isPending ? 'Starting…' : 'Trigger outage'}
        confirmDisabled={triggerOutage.isPending}
        onCancel={() => {
          if (!triggerOutage.isPending) setConfirmOutage(false)
        }}
        onConfirm={() => void runOutage()}
      />
      <ConfirmDialog
        open={confirmRestore}
        title="Restore this vehicle to active?"
        description="This updates the vehicle status and live map position to active and resolves its district-outage alert. The simulator may later report a different status."
        confirmLabel={restoreVehicle.isPending ? 'Restoring…' : 'Restore active'}
        confirmDisabled={restoreVehicle.isPending}
        onCancel={() => {
          if (!restoreVehicle.isPending) setConfirmRestore(false)
        }}
        onConfirm={() => void runRestore()}
      />
    </section>
  )
}
