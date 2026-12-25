import { useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import {
  Area,
  CartesianGrid,
  Line,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BatteryLevel } from '@/features/fleet/components/BatteryLevel'
import { VehicleBadge } from '@/features/fleet/components/VehicleBadge'
import { useDistricts, useVehicle, useVehicleHistory } from '@/features/fleet/hooks/useFleetData'
import { kindNames, shortRef } from '@/features/fleet/lib/labels'
import NightMap from '@/features/map/components/NightMap'
import { ApiError } from '@/shared/api/http'
import {
  capitalize,
  formatDate,
  formatDateTime,
  formatElapsed,
  formatTime,
} from '@/shared/lib/format'
import { BackLink } from '@/shared/ui/BackLink'
import { Segmented } from '@/shared/ui/Controls'
import { EmptyState, ErrorState, PageSkeleton } from '@/shared/ui/Feedback'
import { pageClass, panelClass, sectionHeadingClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { StatusDot } from '@/shared/ui/StatusDot'

const axisText = { fill: 'var(--muted-foreground)', fontSize: 13 }

export default function VehicleDetailRoute() {
  const { id = '' } = useParams()
  const vehicle = useVehicle(id)
  const districts = useDistricts()

  if (vehicle.isPending) return <PageSkeleton rows={2} />
  if (vehicle.isError && !vehicle.data) {
    const missing = vehicle.error instanceof ApiError && [400, 404].includes(vehicle.error.status)
    return (
      <>
        <ErrorState
          title={missing ? 'There is no such vehicle' : 'This vehicle could not load'}
          description={
            missing
              ? 'It may have been removed, or the address is mistyped.'
              : 'The vehicle details did not arrive.'
          }
          onRetry={missing ? undefined : () => void vehicle.refetch()}
        />
        <BackLink to="/vehicles">All vehicles</BackLink>
      </>
    )
  }

  const item = vehicle.data
  const latest = item.latestState
  const district = districts.data?.find(({ id: known }) => known === item.homeDistrictId)
  const home = !item.homeDistrictId
    ? 'None'
    : (district?.name ?? (districts.isPending ? 'Loading' : 'Unavailable'))
  const facts: [string, ReactNode][] = [
    ['Reference', item.externalRef],
    ['Battery', <BatteryLevel value={latest?.battery} />],
    ['Speed', latest?.speed == null ? 'No reading' : `${Math.round(latest.speed)} km/h`],
    ['Heading', latest?.heading == null ? 'No reading' : `${Math.round(latest.heading)}°`],
    [
      'Position',
      latest?.lat == null || latest.lon == null
        ? 'No reading'
        : `${latest.lat.toFixed(5)}, ${latest.lon.toFixed(5)}`,
    ],
    ['Home district', home],
  ]

  return (
    <section className={pageClass}>
      <BackLink to="/vehicles">All vehicles</BackLink>
      <div className="mt-3 flex items-center gap-5">
        <VehicleBadge
          kind={item.kind}
          status={item.status}
          className="size-14"
          transitionName="vehicle-icon"
        />
        <PageHeading
          title={`${kindNames[item.kind]} ${shortRef(item.externalRef)}`}
          description={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="flex items-center gap-2 text-foreground">
                <StatusDot status={item.status} />
                {capitalize(item.status)}
              </span>
              {item.retiredAt
                ? `Retired ${formatDate(item.retiredAt)}`
                : latest?.ts
                  ? `Reported ${formatElapsed(latest.ts)} ago`
                  : 'Has not reported yet'}
            </span>
          }
        />
      </div>
      <div className="mt-8 grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <BatteryHistory vehicleId={id} />
        <dl className="order-first self-start border-t border-border xl:order-none xl:mt-14">
          {facts.map(([label, value]) => (
            <div
              key={label}
              className="flex min-h-12 items-center justify-between gap-6 border-b border-border text-[15px]"
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 truncate">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {!item.retiredAt && latest?.lat != null && latest.lon != null && (
        <section aria-labelledby="position-heading" className="mt-10">
          <h3 id="position-heading" className={sectionHeadingClass}>
            Last position
          </h3>
          <div className="mt-4 h-80 overflow-hidden rounded-2xl border border-border lg:h-96">
            <NightMap label={`Last position of ${item.externalRef}`} selectedId={id} />
          </div>
        </section>
      )}
    </section>
  )
}

function BatteryHistory({ vehicleId }: { vehicleId: string }) {
  const [days, setDays] = useState(1)
  const history = useVehicleHistory(vehicleId, days)
  const points =
    history.data?.points.map((point) => ({ ...point, time: Date.parse(point.bucket) })) ?? []

  return (
    <section aria-labelledby="history-heading" className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="history-heading" className={sectionHeadingClass}>
          Average battery
        </h3>
        <Segmented
          label="Period"
          value={String(days)}
          onChange={(value) => setDays(Number(value))}
          options={[
            { value: '1', label: 'Last 24 hours' },
            { value: '7', label: 'Last 7 days' },
          ]}
        />
      </div>
      {history.isPending ? (
        <div
          className="mt-4 h-80 rounded-2xl bg-card motion-safe:animate-pulse"
          aria-label="Loading history"
        />
      ) : history.isError ? (
        <ErrorState
          title="Battery history could not load"
          description="The readings for this period did not arrive."
          onRetry={() => void history.refetch()}
        />
      ) : points.length === 0 ? (
        <EmptyState
          title="No readings in this period"
          description={
            days === 1
              ? 'Try the last 7 days instead.'
              : 'The chart fills in once the vehicle reports.'
          }
        />
      ) : (
        <div
          className={`mt-4 h-80 p-4 pr-5 ${panelClass}`}
          role="img"
          aria-label="Chart of battery level over time"
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="time"
                type="number"
                scale="time"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(value: number) =>
                  days === 1
                    ? formatTime(value)
                    : new Date(value).toLocaleDateString([], { day: 'numeric', month: 'short' })
                }
                tick={axisText}
                stroke="var(--border)"
                minTickGap={48}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                unit="%"
                tick={axisText}
                stroke="var(--border)"
                width={52}
              />
              <Tooltip
                isAnimationActive={false}
                labelFormatter={(value) => formatDateTime(new Date(Number(value)).toISOString())}
                formatter={(value) => [`${Math.round(Number(value))}%`, 'Average battery']}
                contentStyle={{
                  background: 'var(--popover)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  fontSize: 13,
                }}
              />
              <Area
                type="monotone"
                dataKey="batteryAverage"
                stroke="none"
                fill="var(--lamp)"
                fillOpacity={0.08}
                tooltipType="none"
                isAnimationActive={false}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="batteryAverage"
                stroke="var(--lamp)"
                strokeWidth={2}
                dot={points.length === 1}
                isAnimationActive={false}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
