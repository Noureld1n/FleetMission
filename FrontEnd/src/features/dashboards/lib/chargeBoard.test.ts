import { describe, expect, it } from 'vitest'
import { assignLanes, buildRows, ROW_LIMIT } from '@/features/dashboards/lib/chargeBoard'
import { shortRef } from '@/features/fleet/lib/labels'
import type { DistrictResponse, VehicleResponse } from '@/shared/types/contracts'

const district = (id: string, name: string) => ({ id, name }) as DistrictResponse
const vehicle = (id: string, homeDistrictId: string | null, battery?: number, retired = false) =>
  ({
    id,
    homeDistrictId,
    retiredAt: retired ? '2026-01-01T00:00:00Z' : null,
    latestState: battery == null ? null : { battery },
  }) as VehicleResponse

describe('charge board', () => {
  it('groups vehicles by district, lowest charge first', () => {
    const rows = buildRows(
      [district('m', 'Maadi'), district('d', 'Downtown')],
      [vehicle('1', 'm', 78), vehicle('2', 'm', 18), vehicle('3', 'm', 5, true)],
    )
    expect(rows.map((row) => row.name)).toEqual(['Downtown', 'Maadi'])
    expect(rows[1].vehicles.map((item) => item.id)).toEqual(['2', '1'])
  })

  it('keeps vehicles with no district or no reading accounted for', () => {
    const rows = buildRows([district('m', 'Maadi')], [vehicle('1', 'm'), vehicle('2', 'gone', 40)])
    expect(rows[0].noReadingCount).toBe(1)
    expect(rows[1]).toMatchObject({ name: 'No district', hiddenCount: 0 })
  })

  it('caps crowded rows at the lowest-charged vehicles', () => {
    const many = Array.from({ length: ROW_LIMIT + 5 }, (_, i) => vehicle(String(i), 'm', i % 100))
    const [row] = buildRows([district('m', 'Maadi')], many)
    expect(row.vehicles).toHaveLength(ROW_LIMIT)
    expect(row.hiddenCount).toBe(5)
  })

  it('stacks only vehicles that would overlap', () => {
    expect(assignLanes([10, 12, 50], 1000, 60)).toEqual([0, 1, 0])
  })

  it('shortens long references only', () => {
    expect(shortRef('FMC-DEMO-N-DR-001')).toBe('DR-001')
    expect(shortRef('DR-001')).toBe('DR-001')
  })
})
