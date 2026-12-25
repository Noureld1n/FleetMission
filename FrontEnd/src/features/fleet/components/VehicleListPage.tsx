import { useEffect, useRef } from 'react'
import { Search } from 'lucide-react'
import { Link, useSearchParams, useViewTransitionState } from 'react-router'
import { BatteryLevel } from '@/features/fleet/components/BatteryLevel'
import { VehicleBadge } from '@/features/fleet/components/VehicleBadge'
import { useDistricts, useVehicleKinds, useVehicles } from '@/features/fleet/hooks/useFleetData'
import { districtOptions, kindNames, matchesSearch, shortRef } from '@/features/fleet/lib/labels'
import { capitalize, formatElapsed, plural } from '@/shared/lib/format'
import {
  VehicleStatusSchema,
  type VehicleResponse,
  type VehicleStatus,
} from '@/shared/types/contracts'
import { SelectField, StatusFilter } from '@/shared/ui/Controls'
import { EmptyState, ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import { fieldClass, pageClass, rowClass, textButtonClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { Pager } from '@/shared/ui/Pager'
import { useCursorPages } from '@/shared/ui/useCursorPages'

const PAGE_SIZE = 50
const rowGrid =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 md:grid-cols-[minmax(0,1.4fr)_6rem_minmax(0,1fr)_13rem] xl:grid-cols-[minmax(0,1.4fr)_7rem_minmax(0,1fr)_8rem_16rem]'
/** Status words stay quiet unless the vehicle needs someone. */
const troubled: Partial<Record<VehicleStatus, string>> = {
  offline: 'text-lamp',
  fault: 'text-fault',
}

export function VehicleListPage() {
  const [params, setParams] = useSearchParams()
  const status = VehicleStatusSchema.safeParse(params.get('status')).data
  const districtId = params.get('district') ?? undefined
  const districts = useDistricts()
  const fleet = useVehicleKinds()
  const pages = useCursorPages()
  const vehicles = useVehicles({
    status,
    district: districtId,
    cursor: pages.cursor,
    limit: PAGE_SIZE,
  })
  const search = params.get('q') ?? ''
  const searchRef = useRef<HTMLInputElement>(null)
  // The address updates a moment after each key, so the box keeps its own text while typing.
  useEffect(() => {
    const input = searchRef.current
    if (input && input !== document.activeElement) input.value = search
  }, [search])
  const matches = fleet.data?.filter(
    (vehicle) =>
      !vehicle.retiredAt &&
      (!districtId || vehicle.homeDistrictId === districtId) &&
      matchesSearch(vehicle, homeOf(vehicle), search),
  )
  const found = matches?.filter((vehicle) => !status || vehicle.status === status)
  // The server pages through the fleet; a search looks through all of it at once.
  const searching = Boolean(search.trim())
  const list = searching ? fleet : vehicles
  const items = searching ? found?.slice(0, PAGE_SIZE) : vehicles.data?.items
  const more = searching
    ? (found?.length ?? 0) > PAGE_SIZE
    : pages.hasPrevious || Boolean(vehicles.data?.nextCursor)
  const districtName = districts.data?.find(({ id }) => id === districtId)?.name

  function setFilter(name: 'district' | 'status' | 'q', value: string) {
    // The address itself, because `params` lags behind it when two changes come close together.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true, preventScrollReset: true })
    pages.reset()
  }

  function homeOf(vehicle: VehicleResponse) {
    if (!vehicle.homeDistrictId) return 'No district'
    const name = districts.data?.find(({ id }) => id === vehicle.homeDistrictId)?.name
    return name ?? (districts.isPending ? '' : 'District unavailable')
  }

  const noun = status ? `${status} vehicle` : 'vehicle'
  const place = districtName ? ` in ${districtName}` : ''
  const total = more || searching ? found?.length : items?.length
  const headline = total == null ? 'Vehicles' : `${plural(total, noun)}${place}`
  const filtered = Boolean(status || districtId || searching)

  return (
    <section className={pageClass}>
      <PageHeading title={headline} />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Search vehicles</span>
          <Search
            className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            ref={searchRef}
            defaultValue={search}
            onChange={(event) => setFilter('q', event.target.value)}
            placeholder="Search"
            className={`${fieldClass} w-full pl-9`}
          />
        </label>
        <SelectField
          label="District"
          hideLabel
          value={districtId ?? ''}
          options={districtOptions(districts.data)}
          onChange={(value) => setFilter('district', value)}
          className="w-44"
        />
        <StatusFilter
          value={status}
          statuses={matches?.map((vehicle) => vehicle.status)}
          onChange={(value) => setFilter('status', value ?? '')}
        />
        {filtered && (
          <button
            type="button"
            onClick={() => {
              if (searchRef.current) searchRef.current.value = ''
              setParams({}, { replace: true, preventScrollReset: true })
              pages.reset()
            }}
            className={textButtonClass}
          >
            Clear filters
          </button>
        )}
        {districts.isError && (
          <button
            type="button"
            onClick={() => void districts.refetch()}
            className={`${textButtonClass} text-lamp`}
          >
            Districts could not load. Try again
          </button>
        )}
      </div>

      <div className="mt-6">
        {list.isPending || (searching && districts.isPending) ? (
          <RowsSkeleton rows={6} label="Loading vehicles" />
        ) : list.isError ? (
          <ErrorState
            title="Vehicles could not load"
            description="The vehicle list did not arrive."
            onRetry={() => void list.refetch()}
          />
        ) : !items?.length ? (
          <EmptyState
            title={filtered ? 'Nothing matches' : 'No vehicles yet'}
            description={
              filtered
                ? 'Clear a filter to see the rest of the fleet.'
                : 'Vehicles appear here once they are registered.'
            }
          />
        ) : (
          <>
            <div
              aria-hidden="true"
              className={`hidden px-3 pb-2 text-[13px] text-muted-foreground md:grid ${rowGrid}`}
            >
              <span>Vehicle</span>
              <span>Status</span>
              <span>District</span>
              <span className="hidden xl:block">Last report</span>
              <span>Battery</span>
            </div>
            <ul className="border-t border-border">
              {items.map((vehicle) => (
                <li key={vehicle.id} className="border-b border-border">
                  <VehicleRow vehicle={vehicle} home={homeOf(vehicle)} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {searching ? (
        more && (
          <p className="mt-4 text-[13px] text-muted-foreground">
            Showing the first {PAGE_SIZE}. Add to the search to narrow it down.
          </p>
        )
      ) : (
        <Pager
          pages={pages}
          nextCursor={vehicles.data?.nextCursor ?? null}
          busy={vehicles.isFetching}
        />
      )}
    </section>
  )
}

function VehicleRow({ vehicle, home }: { vehicle: VehicleResponse; home: string }) {
  const to = `/vehicles/${vehicle.id}`
  const opening = useViewTransitionState(to)
  const { latestState: latest, status } = vehicle
  return (
    <Link
      viewTransition
      to={to}
      title={vehicle.externalRef}
      className={`min-h-12 rounded-lg px-3 py-2 text-[15px] ${rowGrid} ${rowClass}`}
    >
      <span className="flex min-w-0 items-center gap-3">
        <VehicleBadge
          kind={vehicle.kind}
          status={status}
          className="size-8"
          transitionName={opening ? 'vehicle-icon' : undefined}
        />
        <span className="min-w-0">
          <span className="block truncate">
            <span className="font-medium">{shortRef(vehicle.externalRef)}</span>
            <span className="ml-2.5 text-muted-foreground">{kindNames[vehicle.kind]}</span>
          </span>
          <span className="block truncate text-[13px] text-muted-foreground md:hidden">
            {capitalize(status)}
            {home && `, ${home}`}
          </span>
        </span>
      </span>
      <span className={`hidden md:block ${troubled[status] ?? ''}`}>{capitalize(status)}</span>
      <span className="hidden truncate text-muted-foreground md:block">{home}</span>
      <span className="hidden text-muted-foreground tabular-nums xl:block">
        {latest?.ts ? `${formatElapsed(latest.ts)} ago` : 'None yet'}
      </span>
      <BatteryLevel value={latest?.battery} wide />
    </Link>
  )
}
