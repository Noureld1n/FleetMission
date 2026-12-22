import { Link, useSearchParams } from 'react-router'
import { useDistricts, useVehicles } from '@/features/fleet/hooks/useFleetData'
import { kindNames } from '@/features/fleet/lib/labels'
import { capitalize, plural } from '@/shared/lib/format'
import { VehicleStatusSchema, type VehicleResponse } from '@/shared/types/contracts'
import { EmptyState, ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import { fieldClass, labelClass, textButtonClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { Pager } from '@/shared/ui/Pager'
import { StatusDot } from '@/shared/ui/StatusDot'
import { useCursorPages } from '@/shared/ui/useCursorPages'

const PAGE_SIZE = 50
const rowGrid =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 md:grid-cols-[minmax(0,2fr)_1fr_1fr_1.5fr_5rem]'

export function VehicleListPage() {
  const [params, setParams] = useSearchParams()
  const status = VehicleStatusSchema.safeParse(params.get('status')).data
  const districtId = params.get('district') ?? undefined
  const districts = useDistricts()
  const pages = useCursorPages()
  const vehicles = useVehicles({
    status,
    district: districtId,
    cursor: pages.cursor,
    limit: PAGE_SIZE,
  })
  const items = vehicles.data?.items
  const more = pages.hasPrevious || Boolean(vehicles.data?.nextCursor)
  const districtName = districts.data?.find(({ id }) => id === districtId)?.name

  function setFilter(name: 'district' | 'status', value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true })
    pages.reset()
  }

  function homeOf(vehicle: VehicleResponse) {
    if (!vehicle.homeDistrictId) return 'No district'
    const name = districts.data?.find(({ id }) => id === vehicle.homeDistrictId)?.name
    return name ?? (districts.isPending ? '' : 'District unavailable')
  }

  const noun = status ? `${status} vehicle` : 'vehicle'
  const place = districtName ? ` in ${districtName}` : ''
  const headline = !items
    ? 'Vehicles'
    : more
      ? `${capitalize(noun)}s${place}`
      : `${plural(items.length, noun)}${place}`

  return (
    <section>
      <PageHeading
        title={headline}
        description={more ? `Shown ${PAGE_SIZE} at a time.` : undefined}
      />
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <label className={labelClass}>
          Status
          <select
            value={status ?? ''}
            onChange={(event) => setFilter('status', event.target.value)}
            className={`${fieldClass} w-40`}
          >
            <option value="">All statuses</option>
            {VehicleStatusSchema.options.map((value) => (
              <option key={value} value={value}>
                {capitalize(value)}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          District
          <select
            value={districtId ?? ''}
            onChange={(event) => setFilter('district', event.target.value)}
            className={`${fieldClass} w-44`}
          >
            <option value="">All districts</option>
            {districts.data?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        {(status || districtId) && (
          <button
            type="button"
            onClick={() => {
              setParams({}, { replace: true })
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

      <div className="mt-5 border-t border-border">
        {vehicles.isPending ? (
          <RowsSkeleton rows={6} label="Loading vehicles" />
        ) : vehicles.isError ? (
          <ErrorState
            title="Vehicles could not load"
            description="The vehicle list did not arrive."
            onRetry={() => void vehicles.refetch()}
          />
        ) : vehicles.data.items.length === 0 ? (
          <EmptyState
            title={status || districtId ? 'Nothing matches' : 'No vehicles yet'}
            description={
              status || districtId
                ? 'Clear a filter to see the rest of the fleet.'
                : 'Vehicles appear here once they are registered.'
            }
          />
        ) : (
          <>
            <div
              aria-hidden="true"
              className={`hidden border-b border-border py-2 text-[13px] text-muted-foreground md:grid ${rowGrid}`}
            >
              <span>Vehicle</span>
              <span>Type</span>
              <span>Status</span>
              <span>District</span>
              <span className="text-right">Battery</span>
            </div>
            <ul>
              {vehicles.data.items.map((vehicle) => (
                <li key={vehicle.id} className="border-b border-border">
                  <Link
                    to={`/vehicles/${vehicle.id}`}
                    className={`py-3 text-[15px] outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${rowGrid}`}
                  >
                    <span className="truncate font-medium">{vehicle.externalRef}</span>
                    <span className="hidden text-muted-foreground md:block">
                      {kindNames[vehicle.kind]}
                    </span>
                    <span className="flex items-center gap-2">
                      <StatusDot status={vehicle.status} />
                      {capitalize(vehicle.status)}
                    </span>
                    <span className="truncate text-[13px] text-muted-foreground md:text-[15px]">
                      <span className="md:hidden">{kindNames[vehicle.kind]}, </span>
                      {homeOf(vehicle)}
                    </span>
                    <span className="text-right text-[13px] tabular-nums md:text-[15px]">
                      {vehicle.latestState?.battery == null ? (
                        <span className="text-muted-foreground">No reading</span>
                      ) : (
                        `${vehicle.latestState.battery}%`
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <Pager
        pages={pages}
        nextCursor={vehicles.data?.nextCursor ?? null}
        busy={vehicles.isFetching}
      />
    </section>
  )
}
