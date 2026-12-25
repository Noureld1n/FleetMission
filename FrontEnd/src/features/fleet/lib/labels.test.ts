import { describe, expect, it } from 'vitest'
import { matchesSearch } from '@/features/fleet/lib/labels'

const drone = { externalRef: 'FMC-DEMO-N-DR-028', kind: 'drone', status: 'active' } as const

describe('vehicle search', () => {
  it('matches words in any order across reference, type and district', () => {
    expect(matchesSearch(drone, 'Sharm El Sheikh', 'dr-028')).toBe(true)
    expect(matchesSearch(drone, 'Sharm El Sheikh', ' sharm  DRONE ')).toBe(true)
    expect(matchesSearch(drone, 'Sharm El Sheikh', 'sharm scooter')).toBe(false)
  })

  it('lets everything through when empty', () => {
    expect(matchesSearch(drone, '', '')).toBe(true)
  })
})
