import type { Layout } from 'react-grid-layout'
import type { DashboardRequest } from '@/features/dashboards/api/dashboardApi'
import type { DashboardWidget, WidgetType } from '@/shared/types/contracts'

export type WidgetDraft = DashboardWidget

/** Narrower than this, twelve columns are unreadable and widgets stack instead. */
export const GRID_MIN_WIDTH = 900
const COLUMNS = 12
const newSize: Record<WidgetType, { w: number; h: number }> = {
  map: { w: 12, h: 8 },
  live_chart: { w: 6, h: 6 },
  status_tiles: { w: 6, h: 6 },
  alert_list: { w: 6, h: 6 },
}

export function gridLayout(widgets: WidgetDraft[]): Layout {
  return widgets.map((widget) => ({
    i: widget.id,
    x: Math.min(11, widget.gridX),
    y: widget.gridY,
    w: Math.min(12, widget.gridW),
    h: widget.gridH,
    minW: 2,
    minH: 3,
  }))
}

/** The order the grid is read in: row by row, left to right. */
export function stackOrder(widgets: WidgetDraft[], grid: Layout) {
  const place = new Map(grid.map((item) => [item.i, item.y * 12 + item.x]))
  return [...widgets].sort((left, right) => (place.get(left.id) ?? 0) - (place.get(right.id) ?? 0))
}

/** The first gap that is wide enough, so a new widget goes beside the last one, not always below. */
function freePlace(layout: Layout, w: number, h: number) {
  for (let y = 0; ; y++)
    for (let x = 0; x + w <= COLUMNS; x++)
      if (
        layout.every(
          (item) =>
            x + w <= item.x || item.x + item.w <= x || y + h <= item.y || item.y + item.h <= y,
        )
      )
        return { x, y }
}

/** Full rows in reading order: the map with a narrow partner, the rest in pairs. */
export function tidyLayout(widgets: WidgetDraft[], layout: Layout): Layout {
  const queue = stackOrder(widgets, layout)
  const placed = new Map<string, { x: number; y: number; w: number; h: number }>()
  let y = 0
  while (queue.length) {
    const first = queue.shift()!
    const partner = queue.findIndex(({ type }) => type !== 'map')
    const second = partner < 0 ? undefined : queue.splice(partner, 1)[0]
    const w = !second ? COLUMNS : first.type === 'map' ? 8 : 6
    const h = Math.max(newSize[first.type].h, second ? newSize[second.type].h : 0)
    placed.set(first.id, { x: 0, y, w, h })
    if (second) placed.set(second.id, { x: w, y, w: COLUMNS - w, h })
    y += h
  }
  return layout.map((item) => ({ ...item, ...placed.get(item.i) }))
}

export function newWidget(type: WidgetType, layout: Layout): WidgetDraft {
  const { w, h } = newSize[type]
  const { x, y } = freePlace(layout, w, h)
  return {
    id: `local-${crypto.randomUUID()}`,
    type,
    config: {},
    gridX: x,
    gridY: y,
    gridW: w,
    gridH: h,
  }
}

export function toRequest(
  name: string,
  shared: boolean,
  widgets: WidgetDraft[],
  layout: Layout,
): DashboardRequest {
  return {
    name: name.trim(),
    shared,
    widgets: widgets.map((widget) => {
      const place = layout.find((item) => item.i === widget.id)
      return {
        type: widget.type,
        config: widget.config,
        gridX: place?.x ?? widget.gridX,
        gridY: place?.y ?? widget.gridY,
        gridW: place?.w ?? widget.gridW,
        gridH: place?.h ?? widget.gridH,
      }
    }),
  }
}
