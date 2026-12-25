import type { DashboardResponse } from '@/shared/types/contracts'

/** The dashboard's real widget grid, drawn small. */
export function LayoutThumbnail({
  widgets,
  className,
}: {
  widgets: DashboardResponse['widgets']
  className: string
}) {
  const rows = Math.max(6, ...widgets.map((widget) => widget.gridY + widget.gridH))
  return (
    <svg
      viewBox={`0 0 12 ${rows}`}
      preserveAspectRatio="none"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label={`${widgets.length} ${widgets.length === 1 ? 'widget' : 'widgets'}`}
    >
      {widgets.map((widget) => (
        <rect
          key={widget.id}
          x={widget.gridX}
          y={widget.gridY}
          width={widget.gridW}
          height={widget.gridH}
          vectorEffect="non-scaling-stroke"
          className={`stroke-background ${widget.type === 'map' ? 'fill-lamp/80' : 'fill-white/20'}`}
          strokeWidth={1.5}
        />
      ))}
    </svg>
  )
}
