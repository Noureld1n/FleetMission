import { describe, expect, it } from 'vitest'
import {
  FleetSummaryResponseSchema,
  MapClientMessageSchema,
  MapServerMessageSchema,
} from '@/shared/types/contracts'

describe('network contracts', () => {
  it('validates tenant fleet summaries', () => {
    expect(
      FleetSummaryResponseSchema.parse({
        total: 12,
        idle: 2,
        active: 5,
        charging: 1,
        offline: 3,
        fault: 1,
      }),
    ).toMatchObject({ total: 12, fault: 1 })
  })

  it('accepts map heartbeat messages', () => {
    expect(MapClientMessageSchema.parse({ type: 'ping' })).toEqual({ type: 'ping' })
    expect(MapServerMessageSchema.parse({ type: 'pong' })).toEqual({ type: 'pong' })
  })

  it('rejects malformed map snapshots', () => {
    expect(
      MapServerMessageSchema.safeParse({
        type: 'snapshot',
        viewportVersion: 1,
        vehicles: null,
        clusters: null,
      }).success,
    ).toBe(false)
  })
})
