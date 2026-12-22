type Typed = { longitude: string; latitude: string }
type Point = { longitude: number; latitude: number }

/** Turns typed corners into a closed ring, or says which corner is wrong. */
export function parseBoundary(typed: Typed[]): { ring: Point[] } | { error: string } {
  const points: Point[] = []
  for (const [index, corner] of typed.entries()) {
    const longitude = Number(corner.longitude)
    const latitude = Number(corner.latitude)
    if (!corner.longitude.trim() || !corner.latitude.trim())
      return { error: `Enter a longitude and latitude for corner ${index + 1}.` }
    if (!(Math.abs(longitude) <= 180))
      return { error: `Longitude of corner ${index + 1} must be between -180 and 180.` }
    if (!(Math.abs(latitude) <= 90))
      return { error: `Latitude of corner ${index + 1} must be between -90 and 90.` }
    points.push({ longitude, latitude })
  }
  const distinct = new Set(points.map((point) => `${point.longitude},${point.latitude}`))
  if (distinct.size < 3) return { error: 'A district needs at least three different corners.' }
  if (distinct.size < points.length)
    return { error: 'Two corners are the same. Change or remove one of them.' }
  return { ring: [...points, points[0]] }
}
