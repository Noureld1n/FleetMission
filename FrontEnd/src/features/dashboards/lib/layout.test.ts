import { describe, expect, it } from 'vitest'
import { gridLayout, newWidget, stackOrder, toRequest } from '@/features/dashboards/lib/layout'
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
    expect(newWidget('live_chart', grid).gridY).toBe(8)
  })
})
