import { useCallback, useMemo, useState } from 'react'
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
import { ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import { sectionHeadingClass, textButtonClass } from '@/shared/ui/field'
import { StatusDot } from '@/shared/ui/StatusDot'

/** Busier districts draw dots, which pack closer than icons. */
const ICON_ROW_MAX = 16
const SHOWN = 8
const rowGrid =
  'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 sm:grid-cols-[8.5rem_minmax(0,1fr)_7rem]'

export function ChargeBoard() {
  const vehicles = useVehicleKinds()
  const districts = useDistricts()
  const summary = useFleetSummary()
  const [trackWidth, setTrackWidth] = useState(0)
  const [showAll, setShowAll] = useState(false)
  const rowLimit = trackWidth < 600 ? NARROW_ROW_LIMIT : ROW_LIMIT
  const rows = useMemo(
    () =>
      buildRows(districts.data ?? [], vehicles.data ?? [], rowLimit).sort(
        (left, right) =>
          (left.vehicles[0]?.battery ?? Infinity) - (right.vehicles[0]?.battery ?? Infinity) || 0,
      ),
    [districts.data, rowLimit, vehicles.data],
  )

  // A callback, because the track is missing while the board shows an error.
  const trackRef = useCallback((element: HTMLDivElement) => {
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
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1">
        <h3 id="charge-heading" className={sectionHeadingClass}>
          Battery by district
        </h3>
        <button
          type="button"
          onClick={refetch}
          disabled={fetching}
          className={`${textButtonClass} gap-1.5 no-underline`}
        >
          <RefreshCw
            className={`size-3.5 ${fetching ? 'motion-safe:animate-spin' : ''}`}
            aria-hidden="true"
          />
          {vehicles.dataUpdatedAt > 0 ? `Updated ${formatTime(vehicles.dataUpdatedAt)}` : 'Refresh'}
          <span className="sr-only">, refresh now</span>
        </button>
      </div>
      <p className="text-[15px] text-muted-foreground">Lowest charge first</p>

      {failed ? (
        <ErrorState
          title="The battery board could not load"
          description="Vehicle or district data did not arrive."
          onRetry={refetch}
        />
      ) : (
        <div className="mt-5">
          <div className={rowGrid} aria-hidden="true">
            <div className="col-span-2 sm:col-span-1 sm:col-start-2">
              <div className="relative mx-4 h-6 text-[13px] text-muted-foreground tabular-nums">
                <span className="absolute left-0 -translate-x-1/2">0%</span>
                <span
                  className="absolute -translate-x-1/2 whitespace-nowrap text-lamp"
                  style={{ left: `${RESERVE_PCT}%` }}
                >
                  {RESERVE_PCT}% reserve
                </span>
                <span className="absolute left-full -translate-x-1/2">100%</span>
              </div>
              <div className="mx-4" ref={trackRef} />
            </div>
          </div>
          {loading ? (
            <RowsSkeleton rows={6} label="Loading vehicles" />
          ) : rows.length === 0 ? (
            <p className="border-y border-border py-10 text-[15px] text-muted-foreground">
              No districts or vehicles yet. Vehicles appear here once they are registered.
            </p>
          ) : (
            <>
              <ul className="border-t border-border">
                {(showAll ? rows : rows.slice(0, SHOWN)).map((row) => (
                  <DistrictRow key={row.id} row={row} trackWidth={trackWidth} />
                ))}
              </ul>
              {rows.length > SHOWN && (
                <button
                  type="button"
                  aria-expanded={showAll}
                  onClick={() => setShowAll((value) => !value)}
                  className={`${textButtonClass} mt-3`}
                >
                  {showAll ? `Show the ${SHOWN} lowest` : `Show all ${rows.length} districts`}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}

/** Each vehicle sits on its district's line at its battery level. */
function DistrictRow({ row, trackWidth }: { row: BoardRow; trackWidth: number }) {
  const iconic = row.vehicles.length <= ICON_ROW_MAX
  const laneHeight = iconic ? 32 : 24
  const lanes = useMemo(
    () =>
      assignLanes(
        row.vehicles.map((vehicle) => vehicle.battery),
        trackWidth,
        laneHeight,
      ),
    [laneHeight, row.vehicles, trackWidth],
  )
  const laneCount = Math.max(1, ...lanes.map((lane) => lane + 1))
  const lowest = row.vehicles.at(0)
  const highestShown = row.vehicles.at(-1)?.battery
  const notes = [
    row.hiddenCount > 0 && `${row.hiddenCount} more at ${highestShown}% or above`,
    row.noReadingCount > 0 && `${row.noReadingCount} with no battery reading`,
  ].filter(Boolean)

  return (
    <li className={`items-center border-b border-border py-2 ${rowGrid}`}>
      <div className="min-w-0">
        <h4 className="truncate text-[15px]">{row.name}</h4>
        {notes.map((note) => (
          <p key={String(note)} className="text-[13px] text-muted-foreground">
            {note}
          </p>
        ))}
      </div>
      <div className="relative order-last col-span-2 px-4 sm:order-none sm:col-span-1">
        <div
          className="pointer-events-none absolute -inset-y-2 left-4 border-r border-lamp/40 bg-lamp/[0.06]"
          style={{ width: `calc((100% - 2rem) * ${RESERVE_PCT / 100})` }}
        />
        <ul className="relative" style={{ height: laneCount * laneHeight }}>
          {Array.from({ length: laneCount }, (_, lane) => (
            <li
              key={lane}
              aria-hidden="true"
              className="absolute inset-x-0 h-px bg-white/12"
              style={{ top: (lane + 0.5) * laneHeight }}
            />
          ))}
          {trackWidth > 0 &&
            row.vehicles.map((vehicle, index) => (
              <li
                key={vehicle.id}
                className="absolute -translate-1/2"
                style={{ left: `${vehicle.battery}%`, top: (lanes[index] + 0.5) * laneHeight }}
              >
                <Link
                  viewTransition
                  to={`/vehicles/${vehicle.id}`}
                  title={`${shortRef(vehicle.externalRef)}, ${vehicle.status}, ${vehicle.battery}%`}
                  aria-label={`${kindNames[vehicle.kind]} ${vehicle.externalRef}, ${vehicle.status}, ${vehicle.battery}% battery`}
                  className="grid size-6 place-items-center rounded-full bg-background outline-none hover:ring-2 hover:ring-foreground/50 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {iconic ? (
                    <VehicleBadge kind={vehicle.kind} status={vehicle.status} className="size-6" />
                  ) : (
                    <StatusDot status={vehicle.status} />
                  )}
                </Link>
              </li>
            ))}
        </ul>
      </div>
      <p className="text-right text-[13px] whitespace-nowrap text-muted-foreground tabular-nums">
        {lowest ? (
          <>
            {shortRef(lowest.externalRef)}
            <span
              className={`ml-3 text-[15px] font-medium ${lowest.battery <= RESERVE_PCT ? 'text-lamp' : 'text-foreground'}`}
            >
              {lowest.battery}%
            </span>
          </>
        ) : (
          'No vehicles'
        )}
      </p>
    </li>
  )
}
