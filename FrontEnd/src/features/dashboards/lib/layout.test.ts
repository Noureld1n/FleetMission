import { describe, expect, it } from 'vitest'
import {
  gridLayout,
  newWidget,
  stackOrder,
  tidyLayout,
  toRequest,
} from '@/features/dashboards/lib/layout'
import type { DashboardWidget } from '@/shared/types/contracts'

const widgets = [
  { id: 'b', type: 'alert_list', config: {}, gridX: 8, gridY: 0, gridW: 4, gridH: 5 },
  { id: 'a', type: 'map', config: {}, gridX: 0, gridY: 0, gridW: 8, gridH: 8 },
] as DashboardWidget[]

describe('dashboard layout', () => {
  it('stacks in reading order', () => {
    expect(stackOrder(widgets, gridLayout(widgets)).map(({ id }) => id)).toEqual(['a', 'b'])
  })

  it('saves the grid arrangement and puts new widgets below it', () => {
    const grid = gridLayout(widgets)
    expect(toRequest(' Night ', true, widgets, grid)).toMatchObject({
      name: 'Night',
      widgets: [
        { gridX: 8, gridW: 4 },
        { gridX: 0, gridW: 8 },
      ],
    })
    expect(newWidget('live_chart', grid)).toMatchObject({ gridX: 0, gridY: 8 })
  })

  it('puts a second new widget beside the first', () => {
    const first = newWidget('live_chart', [])
    expect(newWidget('alert_list', gridLayout([first]))).toMatchObject({ gridX: 6, gridY: 0 })
  })

  it('tidies overlapping widgets into full rows', () => {
    const at = { config: {}, gridX: 0, gridY: 0, gridW: 6, gridH: 8 }
    const messy = [
      { ...at, id: 'map', type: 'map' },
      { ...at, id: 'chart', type: 'live_chart' },
      { ...at, id: 'alerts', type: 'alert_list', gridY: 3 },
      { ...at, id: 'status', type: 'status_tiles', gridY: 9 },
      { ...at, id: 'last', type: 'live_chart', gridY: 20 },
    ] as DashboardWidget[]
    const places = tidyLayout(messy, gridLayout(messy)).map(({ x, y, w, h }) => [x, y, w, h])
    expect(places).toEqual([
      [0, 0, 8, 8],
      [8, 0, 4, 8],
      [0, 8, 6, 6],
      [6, 8, 6, 6],
      [0, 14, 12, 6],
    ])
  })
})
