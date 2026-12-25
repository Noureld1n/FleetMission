import { useEffect, useRef } from 'react'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'
import { useRealtimeStore } from '@/features/realtime/store/realtimeStore'
import type { FleetMetricPoint } from '@/shared/types/contracts'

type ChartData = [timestamps: number[], values: (number | null)[]]

function upsertPoints(buffer: ChartData, points: FleetMetricPoint[]) {
  for (const point of points) {
    const timestamp = Math.floor(Date.parse(point.bucket) / 1000)
    if (!Number.isFinite(timestamp)) continue
    const [timestamps, values] = buffer
    let low = 0
    let high = timestamps.length
    while (low < high) {
      const middle = (low + high) >>> 1
      if (timestamps[middle] < timestamp) low = middle + 1
      else high = middle
    }
    if (timestamps[low] === timestamp) values[low] = point.batteryAverage
    else {
      timestamps.splice(low, 0, timestamp)
      values.splice(low, 0, point.batteryAverage)
    }
  }
}

/** Fills its container, which must have a height. */
export function StreamingFleetChart({ history }: { history: FleetMetricPoint[] }) {
  const host = useRef<HTMLDivElement>(null)
  const plot = useRef<uPlot | null>(null)
  const buffer = useRef<ChartData>([[], []])
  const dirty = useRef(true)

  useEffect(() => {
    upsertPoints(buffer.current, history)
    dirty.current = true
  }, [history])

  useEffect(() => {
    const seed = useRealtimeStore.getState()
    upsertPoints(buffer.current, seed.metrics)
    const unsubscribe = useRealtimeStore.subscribe((state, previous) => {
      if (state.latestMetric === previous.latestMetric || !state.latestMetric) return
      upsertPoints(buffer.current, [state.latestMetric])
      dirty.current = true
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    const element = host.current
    if (!element) return
    const chart = new uPlot(
      {
        width: Math.max(240, element.clientWidth),
        height: Math.max(120, element.clientHeight),
        scales: {
          // Fixed to the last 24 hours, or uPlot invents dates when there are few readings.
          x: { time: true, range: () => [Date.now() / 1000 - 24 * 60 * 60, Date.now() / 1000] },
          y: { range: () => [0, 100] },
        },
        axes: [
          {
            stroke: '#9fabac',
            grid: { stroke: 'rgba(255, 255, 255, 0.1)', width: 1 },
            ticks: { stroke: 'rgba(255, 255, 255, 0.1)', width: 1 },
            font: '13px Schibsted Grotesk Variable, sans-serif',
          },
          {
            stroke: '#9fabac',
            size: 52,
            values: (_plot, values) => values.map((value) => `${Math.round(value)}%`),
            grid: { stroke: 'rgba(255, 255, 255, 0.1)', width: 1 },
            ticks: { stroke: 'rgba(255, 255, 255, 0.1)', width: 1 },
            font: '13px Schibsted Grotesk Variable, sans-serif',
          },
        ],
        series: [
          {},
          { label: 'Average battery', stroke: '#f0b45f', width: 2, points: { show: false } },
        ],
        legend: { show: false },
        cursor: { drag: { x: false, y: false } },
        padding: [8, 8, 0, 0],
      },
      buffer.current,
      element,
    )
    plot.current = chart

    const observer = new ResizeObserver(([entry]) => {
      if (!entry || entry.contentRect.width < 1 || entry.contentRect.height < 1) return
      chart.setSize({
        width: Math.floor(entry.contentRect.width),
        height: Math.floor(entry.contentRect.height),
      })
    })
    observer.observe(element)
    const timer = window.setInterval(() => {
      if (!dirty.current) return
      const cutoff = Math.floor(Date.now() / 1000) - 24 * 60 * 60
      while (buffer.current[0].length && buffer.current[0][0] < cutoff) {
        buffer.current[0].shift()
        buffer.current[1].shift()
      }
      chart.setData(buffer.current)
      dirty.current = false
    }, 500)

    return () => {
      window.clearInterval(timer)
      observer.disconnect()
      chart.destroy()
      plot.current = null
    }
  }, [])

  return (
    <div
      ref={host}
      className="h-full min-w-0 overflow-hidden"
      role="img"
      aria-label="Chart of the fleet's average battery over the last 24 hours"
    />
  )
}
