import { describe, expect, it } from 'vitest'
import { parseBoundary } from '@/features/fleet/lib/boundary'

const corner = (longitude: string, latitude: string) => ({ longitude, latitude })
const square = [corner('31', '30'), corner('31.1', '30'), corner('31.1', '30.1')]

describe('district boundary', () => {
  it('closes the ring', () => {
    const result = parseBoundary(square)
    expect('ring' in result && result.ring).toHaveLength(4)
  })

  it('names the corner that is wrong', () => {
    expect(parseBoundary([...square, corner('31', '')])).toEqual({
      error: 'Enter a longitude and latitude for corner 4.',
    })
    expect(parseBoundary([corner('200', '30'), ...square])).toHaveProperty(
      'error',
      'Longitude of corner 1 must be between -180 and 180.',
    )
  })

  it('refuses repeated corners', () => {
    expect(parseBoundary([square[0], square[0], square[1]])).toHaveProperty('error')
    expect(parseBoundary([...square, square[0]])).toHaveProperty('error')
  })
})
