import type { Layout } from 'react-grid-layout'
import type { DashboardRequest } from '@/features/dashboards/api/dashboardApi'
import type { DashboardWidget, WidgetType } from '@/shared/types/contracts'

export type WidgetDraft = DashboardWidget

/** Narrower than this, twelve columns are unreadable and widgets stack instead. */
export const GRID_MIN_WIDTH = 900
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

export function newWidget(type: WidgetType, layout: Layout): WidgetDraft {
  const { w, h } = newSize[type]
  return {
    id: `local-${crypto.randomUUID()}`,
    type,
    config: {},
    gridX: 0,
    gridY: Math.max(0, ...layout.map((item) => item.y + item.h)),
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
