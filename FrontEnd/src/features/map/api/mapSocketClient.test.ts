// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/features/auth/store/authStore'
import { MapSocketClient } from '@/features/map/api/mapSocketClient'
import { useMapStore } from '@/features/map/store/mapStore'

class FakeSocket {
  static OPEN = 1
  static CONNECTING = 0
  static all: FakeSocket[] = []
  readyState = FakeSocket.OPEN
  sent: string[] = []
  onopen?: () => void
  onmessage?: (event: { data: string }) => void
  onclose?: (event: { code: number }) => void
  constructor() {
    FakeSocket.all.push(this)
  }
  send(data: string) {
    this.sent.push(data)
  }
  close(code: number) {
    // Same rule as a browser: a page may only close with these codes.
    if (code !== 1000 && (code < 3000 || code > 4999)) throw new Error('InvalidAccessError')
  }
}

describe('map socket', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('WebSocket', FakeSocket)
    FakeSocket.all = []
    useMapStore.getState().clearMap()
    useAuthStore.setState({ accessToken: 'token' })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('reconnects when the connection goes silent', () => {
    const client = new MapSocketClient('token')
    client.start()
    FakeSocket.all[0].onopen?.()
    FakeSocket.all[0].onmessage?.({ data: '{"type":"ready"}' })
    vi.advanceTimersByTime(48_000)
    expect(FakeSocket.all).toHaveLength(2)
    client.stop()
  })

  it('retries, and keeps the session, when the server does not answer the sign-in', () => {
    const client = new MapSocketClient('token')
    client.start()
    FakeSocket.all[0].onopen?.()
    vi.advanceTimersByTime(15_000)
    expect(FakeSocket.all).toHaveLength(2)
    expect(useAuthStore.getState().accessToken).toBe('token')
    client.stop()
  })

  it('asks for the current view again so vehicles that left it disappear', () => {
    const client = new MapSocketClient('token')
    client.start()
    const [socket] = FakeSocket.all
    socket.onopen?.()
    socket.onmessage?.({ data: '{"type":"ready"}' })
    client.queueViewport({ west: 30, south: 29, east: 32, north: 31, zoom: 13 })
    vi.advanceTimersByTime(200)
    const views = () => socket.sent.filter((message) => message.includes('viewport')).length
    const before = views()
    vi.advanceTimersByTime(30_000)
    expect(views()).toBe(before + 1)
    client.stop()
  })
})
