import type * as maplibregl from 'maplibre-gl'

const GROUND = '#15191b'
const WATER = '#163a4d'

// Decided per road class, not per layer, because basemap styles group classes differently.
const roadColor: maplibregl.ExpressionSpecification = [
  'match',
  ['get', 'class'],
  ['motorway', 'trunk'],
  '#b98a4c',
  'primary',
  '#7d6240',
  ['secondary', 'tertiary'],
  '#4a4032',
  '#2b2c2a',
]
const roadWeight = (
  motorway: number,
  primary: number,
  middle: number,
  minor: number,
): maplibregl.ExpressionSpecification => [
  'match',
  ['get', 'class'],
  ['motorway', 'trunk'],
  motorway,
  'primary',
  primary,
  ['secondary', 'tertiary'],
  middle,
  minor,
]
const roadWidth: maplibregl.ExpressionSpecification = [
  'interpolate',
  ['exponential', 1.4],
  ['zoom'],
  8,
  roadWeight(0.8, 0.5, 0.2, 0),
  12,
  roadWeight(1.8, 1.3, 0.9, 0.4),
  16,
  roadWeight(7, 6, 4.5, 3),
]

/**
 * Repaints any OpenMapTiles-based style as a city at night: dark ground, lamp-lit streets.
 * Matching on source layer rather than layer id keeps it working across basemap styles.
 */
export function paintNight(map: maplibregl.Map) {
  for (const layer of map.getStyle().layers) {
    const source = 'source-layer' in layer ? (layer['source-layer'] ?? '') : ''
    const { id, type } = layer
    const hide = () => map.setLayoutProperty(id, 'visibility', 'none')
    if (type === 'background') map.setPaintProperty(id, 'background-color', GROUND)
    else if (source === 'water' && type === 'fill') {
      map.setPaintProperty(id, 'fill-color', WATER)
      map.setPaintProperty(id, 'fill-opacity', 1)
    } else if (source === 'transportation' && type === 'line') {
      if (/casing|rail|path|pedestrian/.test(id)) hide()
      else {
        map.setPaintProperty(id, 'line-color', roadColor)
        map.setPaintProperty(id, 'line-width', roadWidth)
        map.setPaintProperty(id, 'line-opacity', 1)
      }
    } else if (source === 'place' && type === 'symbol') {
      map.setLayoutProperty(id, 'text-field', ['coalesce', ['get', 'name:en'], ['get', 'name']])
      map.setLayoutProperty(id, 'text-transform', 'none')
      map.setLayoutProperty(id, 'text-letter-spacing', 0)
      map.setLayoutProperty(id, 'text-size', 12)
      map.setLayoutProperty(id, 'text-padding', 28)
      map.setPaintProperty(id, 'text-color', '#7f8b8d')
      map.setPaintProperty(id, 'text-halo-color', GROUND)
      map.setPaintProperty(id, 'text-halo-width', 1.5)
    } else if (source === 'boundary') map.setPaintProperty(id, 'line-color', '#2f3739')
    else hide()
  }
}
