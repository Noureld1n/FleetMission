import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { RefreshCw } from 'lucide-react'
import {
  assignLanes,
  buildRows,
  NARROW_ROW_LIMIT,
  RESERVE_PCT,
  ROW_LIMIT,
  type BoardRow,
} from '@/features/dashboards/lib/chargeBoard'
import { VehicleBadge } from '@/features/fleet/components/VehicleBadge'
import { useDistricts, useFleetSummary, useVehicleKinds } from '@/features/fleet/hooks/useFleetData'
import { kindNames, shortRef } from '@/features/fleet/lib/labels'
import { formatTime } from '@/shared/lib/format'
import { ErrorState } from '@/shared/ui/Feedback'
import { StatusDot } from '@/shared/ui/StatusDot'

const LABELLED_ROW_MAX = 16
const rowGrid = 'md:grid md:grid-cols-[8rem_minmax(0,1fr)] md:gap-x-4'

export function ChargeBoard() {
  const vehicles = useVehicleKinds()
  const districts = useDistricts()
  const summary = useFleetSummary()
  const trackRef = useRef<HTMLDivElement>(null)
  const [trackWidth, setTrackWidth] = useState(0)
  const rowLimit = trackWidth < 600 ? NARROW_ROW_LIMIT : ROW_LIMIT
  const rows = useMemo(
    () => buildRows(districts.data ?? [], vehicles.data ?? [], rowLimit),
    [districts.data, rowLimit, vehicles.data],
  )

  useLayoutEffect(() => {
    const element = trackRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setTrackWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const refetch = () =>
    void Promise.all([vehicles.refetch(), districts.refetch(), summary.refetch()])
  const failed = vehicles.isError || districts.isError
  const loading = vehicles.isPending || districts.isPending
  const fetching = vehicles.isFetching || districts.isFetching

  return (
    <section aria-labelledby="charge-heading">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <h3 id="charge-heading" className="text-lg leading-tight font-semibold">
          Battery by district
        </h3>
        <div className="ml-auto flex items-center gap-4 text-[13px] text-muted-foreground">
          {vehicles.dataUpdatedAt > 0 && (
            <span className="hidden sm:inline">Updated {formatTime(vehicles.dataUpdatedAt)}</span>
          )}
          <button
            type="button"
            onClick={refetch}
            disabled={fetching}
            className="flex min-h-9 items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw
              className={`size-3.5 ${fetching ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </div>

      {failed ? (
        <div className="mt-5">
          <ErrorState
            title="The charge board could not load"
            description="Vehicle or district data did not arrive."
            onRetry={refetch}
          />
        </div>
      ) : (
        <div className="mt-5">
          <div className={rowGrid} aria-hidden="true">
            <div className="md:col-start-2">
              <div className="relative mx-7 h-6 text-[13px] text-muted-foreground tabular-nums">
                <span className="absolute left-0 -translate-x-1/2">0%</span>
                <span
                  className="absolute -translate-x-1/2 text-lamp"
                  style={{ left: `${RESERVE_PCT}%` }}
                >
                  {RESERVE_PCT}%<span className="hidden sm:inline"> reserve</span>
                </span>
                <span className="absolute left-1/2 -translate-x-1/2">50%</span>
                <span className="absolute left-full -translate-x-1/2">100%</span>
              </div>
              <div className="mx-7" ref={trackRef} />
            </div>
          </div>
          {loading ? (
            <div aria-busy="true" aria-label="Loading vehicles">
              {[0, 1, 2].map((row) => (
                <div key={row} className="h-24 border-b border-border motion-safe:animate-pulse">
                  <div className="h-full w-44 bg-card/60" />
                </div>
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="border-b border-border py-10 text-[15px] text-muted-foreground">
              No districts or vehicles yet. Vehicles appear here once they are registered.
            </p>
          ) : (
            rows.map((row) => <DistrictRow key={row.id} row={row} trackWidth={trackWidth} />)
          )}
        </div>
      )}
    </section>
  )
}

function DistrictRow({ row, trackWidth }: { row: BoardRow; trackWidth: number }) {
  const labelled = row.vehicles.length <= LABELLED_ROW_MAX
  const laneHeight = labelled ? 70 : 24
  const lanes = useMemo(
    () =>
      assignLanes(
        row.vehicles.map((vehicle) => vehicle.battery),
        trackWidth,
        labelled ? 58 : 24,
      ),
    [labelled, row.vehicles, trackWidth],
  )
  const laneCount = Math.max(1, ...lanes.map((lane) => lane + 1))
  const highestShown = row.vehicles.at(-1)?.battery
  const notes = [
    row.hiddenCount > 0 && `${row.hiddenCount} more at ${highestShown}% or above`,
    row.noReadingCount > 0 && `${row.noReadingCount} with no battery reading`,
  ].filter(Boolean)

  return (
    <div className={`relative border-b border-border pt-4 md:pt-0 ${rowGrid}`}>
      <div className="relative z-10 md:pt-3">
        <h4 className="text-[15px] font-medium">{row.name}</h4>
        {notes.map((note) => (
          <p key={String(note)} className="mt-2 text-[13px] text-muted-foreground">
            {note}
          </p>
        ))}
      </div>
      <div className="relative px-7">
        <div
          className="pointer-events-none absolute inset-y-0 left-7 bg-lamp/[0.08]"
          style={{ width: `calc((100% - 3.5rem) * ${RESERVE_PCT / 100})` }}
        />
        <ul className="relative my-2.5" style={{ height: laneCount * laneHeight }}>
          {labelled &&
            Array.from({ length: laneCount }, (_, lane) => (
              <li
                key={lane}
                aria-hidden="true"
                className="absolute inset-x-0 h-px bg-white/12"
                style={{ top: lane * laneHeight + 17 }}
              />
            ))}
          {trackWidth > 0 &&
            row.vehicles.map((vehicle, index) => (
              <li
                key={vehicle.id}
                className="absolute -translate-x-1/2"
                style={{ left: `${vehicle.battery}%`, top: lanes[index] * laneHeight }}
              >
                <Link
                  viewTransition
                  to={`/vehicles/${vehicle.id}`}
                  title={`${vehicle.externalRef}, ${vehicle.status}, ${vehicle.battery}%`}
                  aria-label={`${kindNames[vehicle.kind]} ${vehicle.externalRef}, ${vehicle.status}, ${vehicle.battery}% battery`}
                  className="flex flex-col items-center rounded-lg px-1.5 py-1 transition-colors outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {labelled ? (
                    <VehicleBadge
                      kind={vehicle.kind}
                      status={vehicle.status}
                      className="size-[26px] bg-background"
                    />
                  ) : (
                    <StatusDot status={vehicle.status} />
                  )}
                  {labelled && (
                    <span className="text-center whitespace-nowrap">
                      <span
                        className={`block mt-1 text-[14px] leading-5 font-semibold tabular-nums ${vehicle.battery <= RESERVE_PCT ? 'text-lamp' : ''}`}
                      >
                        {vehicle.battery}%
                      </span>
                      <span className="block text-[13px] leading-4 text-muted-foreground">
                        {shortRef(vehicle.externalRef)}
                      </span>
                    </span>
                  )}
                </Link>
              </li>
            ))}
        </ul>
      </div>
    </div>
  )
}
