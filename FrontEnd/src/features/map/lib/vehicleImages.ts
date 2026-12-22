import type * as maplibregl from 'maplibre-gl'
import { kindGlyphs, statusHex } from '@/features/fleet/lib/vehicleGlyphs'
import { VehicleStatusSchema, type VehicleKind, type VehicleStatus } from '@/shared/types/contracts'

const RATIO = 3
const SIZE = 36
const GROUND = '#15191b'

export const vehicleImage = (kind: VehicleKind | undefined, status: VehicleStatus) =>
  `vehicle-${kind ?? 'unknown'}-${status}`

/** Disc, ring and drawing are one image, so stacked vehicles cover each other cleanly. */
function draw(kind: VehicleKind | undefined, status: VehicleStatus) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE * RATIO
  const context = canvas.getContext('2d')
  if (!context) return null
  context.scale(RATIO, RATIO)
  const disc = (radius: number, color: string) => {
    context.beginPath()
    context.arc(SIZE / 2, SIZE / 2, radius, 0, Math.PI * 2)
    context.fillStyle = color
    context.fill()
  }
  const color = statusHex[status]
  if (status === 'fault') disc(17, color)
  disc(15, GROUND)
  disc(13, color)
  if (status === 'offline') disc(11, GROUND)
  const ink = status === 'offline' ? color : GROUND
  if (kind) {
    const scale = 16 / 24
    context.translate(SIZE / 2 - 8, SIZE / 2 - 8)
    context.scale(scale, scale)
    context.strokeStyle = ink
    context.lineWidth = 2.4
    context.lineCap = context.lineJoin = 'round'
    context.stroke(new Path2D(kindGlyphs[kind]))
  } else disc(3, ink)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

export function addVehicleImages(map: maplibregl.Map) {
  for (const kind of [...(Object.keys(kindGlyphs) as VehicleKind[]), undefined])
    for (const status of VehicleStatusSchema.options) {
      const image = draw(kind, status)
      if (image) map.addImage(vehicleImage(kind, status), image, { pixelRatio: RATIO })
    }
}
