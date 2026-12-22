// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { updateAlertCaches } from '@/features/realtime/api/eventStreamClient'
import { queryKeys } from '@/shared/api/queryKeys'
import type { AlertResponse } from '@/shared/types/contracts'

const alert = (id: string, status: AlertResponse['status']) =>
  ({ id, status, severity: 'warning' }) as AlertResponse

describe('alert caches', () => {
  it('adds a new alert to the first page only', () => {
    const client = new QueryClient()
    const first = queryKeys.alerts({ limit: 20, status: 'open' })
    const later = queryKeys.alerts({ limit: 20, status: 'open', cursor: 'a' })
    client.setQueryData(first, { items: [alert('a', 'open')], nextCursor: 'a' })
    client.setQueryData(later, { items: [alert('b', 'open')], nextCursor: null })
    updateAlertCaches(client, alert('new', 'open'))
    const ids = (key: readonly unknown[]) =>
      client.getQueryData<{ items: AlertResponse[] }>(key)?.items.map(({ id }) => id)
    expect(ids(first)).toEqual(['new', 'a'])
    expect(ids(later)).toEqual(['b'])
  })

  it('drops an alert from lists it no longer matches', () => {
    const client = new QueryClient()
    const key = queryKeys.alerts({ limit: 1, status: 'open' })
    client.setQueryData(key, { items: [alert('a', 'open')], nextCursor: 'a' })
    updateAlertCaches(client, alert('a', 'resolved'))
    expect(client.getQueryData<{ items: AlertResponse[] }>(key)?.items).toEqual([])
  })
})
