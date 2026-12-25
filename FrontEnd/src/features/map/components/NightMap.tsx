import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import * as maplibregl from 'maplibre-gl'
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Link, useNavigate } from 'react-router'
import { useOutageDistricts } from '@/features/alerts/hooks/useAlerts'
import { useDistricts, useVehicleKinds } from '@/features/fleet/hooks/useFleetData'
import { kindNames, shortRef } from '@/features/fleet/lib/labels'
import { statusHex } from '@/features/fleet/lib/vehicleGlyphs'
import { resolveMissingBasemapImages } from '@/features/map/lib/basemapImages'
import {
  clustersGeoJson,
  districtsGeoJson,
  mergeVehicles,
  sendViewportForMap,
  type MapVehicle,
} from '@/features/map/lib/mapData'
import { paintNight } from '@/features/map/lib/nightStyle'
import { addVehicleImages, vehicleImage } from '@/features/map/lib/vehicleImages'
import { useMapStore } from '@/features/map/store/mapStore'
import { useMapSocket } from '@/features/realtime/mapSocketContext'
import { queryKeys } from '@/shared/api/queryKeys'
import type { DistrictResponse, VehicleResponse, VehicleStatus } from '@/shared/types/contracts'

maplibregl.setWorkerUrl(mapWorkerUrl)

const mapStyle = import.meta.env.VITE_MAP_STYLE_URL?.trim()
const empty = { type: 'FeatureCollection' as const, features: [] }
const labelFont = ['Noto Sans Regular']
const statusColor: maplibregl.ExpressionSpecification = [
  'match',
  ['get', 'status'],
  'active',
  statusHex.active,
  'charging',
  statusHex.charging,
  'offline',
  statusHex.offline,
  'fault',
  statusHex.fault,
  statusHex.idle,
]

/** Below this size single vehicles say more than counts, so zooming out does not group them. */
const GROUP_ABOVE = 300

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export type MapFilter = { status?: VehicleStatus; districtId?: string }

function vehicleFeatures(vehicles: MapVehicle[]) {
  return {
    type: 'FeatureCollection' as const,
    features: vehicles.map(({ id, lon, lat, status, record }) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [lon, lat] },
      properties: {
        id,
        status,
        ref: record ? shortRef(record.externalRef) : '',
        kind: record ? kindNames[record.kind] : 'Vehicle',
        image: vehicleImage(record?.kind, status),
      },
    })),
  }
}

/** District names sit on the top left corner, clear of the vehicles inside. */
function nameFeatures(districts: DistrictResponse[], outages: Set<string>) {
  return {
    type: 'FeatureCollection' as const,
    features: districts.map((district) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: boundsOf([district]).getNorthWest().toArray(),
      },
      properties: { name: district.name, active: outages.has(district.id) ? 1 : 0 },
    })),
  }
}

function boundsOf(districts: DistrictResponse[]) {
  const bounds = new maplibregl.LngLatBounds()
  for (const { boundary } of districts)
    for (const ring of boundary.coordinates)
      for (const [lon, lat] of ring) bounds.extend([lon, lat])
  return bounds
}

export default function NightMap({
  label = 'Map of the fleet',
  status,
  districtId,
  selectedId = null,
  onSelect,
  fitRequest = 0,
  cooperative = true,
  inset = 0,
}: MapFilter & {
  label?: string
  selectedId?: string | null
  /** Without it, a vehicle opens its own page. */
  onSelect?: (id: string) => void
  /** Raise this number to frame the district, or all districts, again. */
  fitRequest?: number
  /** Leaves plain scrolling to the page; turn off only where the page itself does not scroll. */
  cooperative?: boolean
  /** Pixels on the left that a panel covers, so nothing is centered behind it. */
  inset?: number
}) {
  const host = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibregl.Map | null>(null)
  const [error, setError] = useState(
    mapStyle ? '' : 'No map style is set. Add VITE_MAP_STYLE_URL to FrontEnd/.env.',
  )
  const { sendViewport } = useMapSocket()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const districts = useDistricts()
  const vehicles = useVehicleKinds()
  const outages = useOutageDistricts()
  const fitted = useRef('')
  const arrived = useRef(false)
  const selectRef = useRef<(id: string) => void>(undefined)

  useEffect(() => {
    selectRef.current =
      onSelect ?? ((id) => void navigate(`/vehicles/${id}`, { viewTransition: true }))
  }, [navigate, onSelect])

  useEffect(() => {
    if (!host.current || !mapStyle) return
    let instance: maplibregl.Map
    try {
      instance = new maplibregl.Map({
        container: host.current,
        style: mapStyle,
        center: [31.2357, 30.0444],
        zoom: 9.5,
        cooperativeGestures: cooperative,
        attributionControl: { compact: true },
      })
    } catch {
      window.setTimeout(() => setError('This browser could not start the map.'), 0)
      return
    }
    resolveMissingBasemapImages(instance)
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    let loaded = false
    const popup = new maplibregl.Popup({ closeButton: false, offset: 20 })

    instance.on('load', () => {
      loaded = true
      paintNight(instance)
      addVehicleImages(instance)
      for (const id of ['districts', 'district-names', 'clusters', 'vehicles'])
        instance.addSource(`night-${id}`, { type: 'geojson', data: empty })
      instance.addLayer({
        id: 'night-district-fill',
        type: 'fill',
        source: 'night-districts',
        paint: {
          'fill-color': ['case', ['==', ['get', 'active'], 1], '#f5826f', '#f2e6d0'],
          'fill-opacity': ['case', ['==', ['get', 'active'], 1], 0.09, 0.04],
        },
      })
      instance.addLayer({
        id: 'night-district-line',
        type: 'line',
        source: 'night-districts',
        paint: {
          'line-color': ['case', ['==', ['get', 'active'], 1], '#f5826f', '#f2e6d0'],
          'line-opacity': ['case', ['==', ['get', 'active'], 1], 0.9, 0.35],
        },
      })
      instance.addLayer({
        id: 'night-cluster',
        type: 'circle',
        source: 'night-clusters',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 1, 13, 100, 26, 1000, 38],
          'circle-color': '#f2e6d0',
        },
      })
      instance.addLayer({
        id: 'night-cluster-count',
        type: 'symbol',
        source: 'night-clusters',
        layout: {
          'text-field': ['to-string', ['get', 'count']],
          'text-font': labelFont,
          'text-size': 13,
        },
        paint: { 'text-color': '#1c1a16' },
      })
      instance.addLayer({
        id: 'night-vehicle-glow',
        type: 'circle',
        source: 'night-vehicles',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 18, 11, 26],
          'circle-blur': 1,
          'circle-color': statusColor,
          'circle-opacity': 0.4,
        },
      })
      instance.addLayer({
        id: 'night-vehicle-selected',
        type: 'circle',
        source: 'night-vehicles',
        filter: ['==', ['get', 'id'], ''],
        paint: {
          'circle-radius': 20,
          'circle-color': 'transparent',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#f2e6d0',
        },
      })
      instance.addLayer({
        id: 'night-vehicle',
        type: 'symbol',
        source: 'night-vehicles',
        layout: {
          'icon-image': ['get', 'image'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 5, 0.85, 11, 1],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          // Vehicles of one city stack when zoomed out; the ones needing attention go on top.
          'symbol-sort-key': ['match', ['get', 'status'], 'fault', 2, 'offline', 1, 0],
        },
      })
      instance.addLayer({
        id: 'night-vehicle-label',
        type: 'symbol',
        minzoom: 10.5,
        source: 'night-vehicles',
        layout: {
          'text-field': ['get', 'ref'],
          'text-font': labelFont,
          'text-size': 12,
          'text-anchor': 'left',
          'text-offset': [1.6, 0],
          'text-optional': true,
        },
        paint: { 'text-color': '#eceeec', 'text-halo-color': '#15191b', 'text-halo-width': 1.5 },
      })
      instance.addLayer({
        id: 'night-district-name',
        type: 'symbol',
        source: 'night-district-names',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': labelFont,
          'text-size': 13,
          'text-anchor': 'bottom-left',
          // Zoomed out, a district shrinks to a point under its vehicles, so its name moves up.
          'text-offset': [
            'interpolate',
            ['linear'],
            ['zoom'],
            7,
            ['literal', [0, -1]],
            10,
            ['literal', [0, -0.3]],
          ],
          // Crowded names give way as the map zooms out; a district with an outage keeps its name.
          'symbol-sort-key': ['-', 0, ['get', 'active']],
        },
        paint: {
          'text-color': ['case', ['==', ['get', 'active'], 1], '#f5826f', '#f2e6d0'],
          'text-halo-color': '#15191b',
          'text-halo-width': 2,
        },
      })
      instance.on('mousemove', 'night-vehicle', ({ features }) => {
        const feature = features?.[0]
        if (feature?.geometry.type !== 'Point') return
        instance.getCanvas().style.cursor = 'pointer'
        popup
          .setLngLat(feature.geometry.coordinates as [number, number])
          .setText(
            `${feature.properties.kind} ${feature.properties.ref}: ${feature.properties.status}`,
          )
          .addTo(instance)
      })
      instance.on('mouseleave', 'night-vehicle', () => {
        instance.getCanvas().style.cursor = ''
        popup.remove()
      })
      instance.on('click', 'night-vehicle', ({ features }) => {
        const id: unknown = features?.[0]?.properties.id
        if (typeof id === 'string') selectRef.current?.(id)
      })
      instance.on('moveend', () => sendViewportForMap(instance, sendViewport))
      sendViewportForMap(instance, sendViewport)
      setMap(instance)
    })
    instance.on('error', (event) => {
      // Once the map is up, a single missing tile is no reason to take it away.
      if (loaded) return
      console.warn('Map style failed to load', event.error)
      setError('The map style could not load.')
    })
    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(host.current)
    return () => {
      observer.disconnect()
      popup.remove()
      instance.remove()
      setMap(null)
      fitted.current = ''
      arrived.current = false
    }
  }, [cooperative, sendViewport])

  useEffect(() => {
    if (!map) return
    const known = vehicles.data ?? []
    let frame: number | null = null
    const draw = () => {
      frame = null
      const { dataMode, clusters, viewport, vehicles: live } = useMapStore.getState()
      const filtered = Boolean(status || districtId)
      const clustered = dataMode === 'clusters' && known.length > GROUP_ABOVE && !filtered
      const shown = mergeVehicles(known, live).filter(
        (vehicle) =>
          (!status || vehicle.status === status) &&
          (!districtId || vehicle.record?.homeDistrictId === districtId),
      )
      map
        .getSource<maplibregl.GeoJSONSource>('night-vehicles')
        ?.setData(clustered ? empty : vehicleFeatures(shown))
      map
        .getSource<maplibregl.GeoJSONSource>('night-clusters')
        ?.setData(clustered ? clustersGeoJson(clusters, viewport?.zoom ?? 0) : empty)
    }
    draw()
    const unsubscribe = useMapStore.subscribe(() => {
      frame ??= requestAnimationFrame(draw)
    })
    return () => {
      unsubscribe()
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [districtId, map, status, vehicles.data])

  useEffect(() => {
    const items = districts.data
    if (!map || !items) return
    map
      .getSource<maplibregl.GeoJSONSource>('night-districts')
      ?.setData(districtsGeoJson(items, outages))
    map
      .getSource<maplibregl.GeoJSONSource>('night-district-names')
      ?.setData(nameFeatures(items, outages))
    const focus = items.filter(({ id }) => id === districtId)
    const frame = `${focus.length ? districtId : ''}:${fitRequest}`
    if (fitted.current === frame || items.length === 0) return
    const first = fitted.current === ''
    fitted.current = frame
    map.fitBounds(boundsOf(focus.length ? focus : items), {
      padding: { top: 56, right: 56, bottom: 56, left: 56 + inset },
      maxZoom: 14,
      // The first view is simply there; after that the map travels, so the way stays clear.
      animate: !first && !reducedMotion(),
      duration: 900,
    })
  }, [districtId, districts.data, fitRequest, inset, map, outages])

  // After the district effect, so an opening view ends on the selected vehicle.
  const ready = Boolean(vehicles.data) && !districts.isPending
  useEffect(() => {
    if (!map) return
    map.setFilter('night-vehicle-selected', ['==', ['get', 'id'], selectedId ?? ''])
    if (!ready) return
    const first = !arrived.current
    arrived.current = true
    if (!selectedId) return
    // Read once per selection: following every update would fight whoever is panning the map.
    const target = mergeVehicles(
      queryClient.getQueryData<VehicleResponse[]>(queryKeys.vehicleKinds()) ?? [],
      useMapStore.getState().vehicles,
    ).find(({ id }) => id === selectedId)
    if (target)
      map.easeTo({
        center: [target.lon, target.lat],
        zoom: Math.max(map.getZoom(), 12),
        offset: [inset / 2, 0],
        duration: first || reducedMotion() ? 0 : 500,
      })
  }, [inset, map, queryClient, ready, selectedId])

  if (error)
    return (
      <div className="grid h-full place-items-center bg-card p-8 text-center text-[15px] text-muted-foreground">
        <p>
          {error} You can still{' '}
          <Link
            viewTransition
            to="/vehicles"
            className="text-foreground underline underline-offset-4"
          >
            browse vehicles
          </Link>
          .
        </p>
      </div>
    )
  return (
    <div
      ref={host}
      className="night-map h-full w-full bg-background"
      role="region"
      aria-label={label}
    />
  )
}
