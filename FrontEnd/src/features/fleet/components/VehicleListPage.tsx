import { Link, useSearchParams, useViewTransitionState } from 'react-router'
import { BatteryLevel } from '@/features/fleet/components/BatteryLevel'
import { VehicleBadge } from '@/features/fleet/components/VehicleBadge'
import { useDistricts, useVehicleKinds, useVehicles } from '@/features/fleet/hooks/useFleetData'
import { districtOptions, kindNames, shortRef } from '@/features/fleet/lib/labels'
import { capitalize, plural } from '@/shared/lib/format'
import { VehicleStatusSchema, type VehicleResponse } from '@/shared/types/contracts'
import { SelectField, StatusFilter } from '@/shared/ui/Controls'
import { EmptyState, ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import { panelClass, rowClass, textButtonClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { Pager } from '@/shared/ui/Pager'
import { useCursorPages } from '@/shared/ui/useCursorPages'

const PAGE_SIZE = 50
const rowGrid =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 md:grid-cols-[minmax(0,2fr)_1fr_1fr_1.5fr_8rem]'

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
  const items = vehicles.data?.items
  const inDistrict = fleet.data?.filter(
    (vehicle) => !vehicle.retiredAt && (!districtId || vehicle.homeDistrictId === districtId),
  )
  const more = pages.hasPrevious || Boolean(vehicles.data?.nextCursor)
  const districtName = districts.data?.find(({ id }) => id === districtId)?.name

  function setFilter(name: 'district' | 'status', value: string) {
    const next = new URLSearchParams(params)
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
  const total = more
    ? inDistrict?.filter((vehicle) => !status || vehicle.status === status).length
    : items?.length
  const headline = total == null ? 'Vehicles' : `${plural(total, noun)}${place}`

  return (
    <section>
      <PageHeading
        title={headline}
        description={more ? `Shown ${PAGE_SIZE} at a time.` : undefined}
      />
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <SelectField
          label="District"
          value={districtId ?? ''}
          options={districtOptions(districts.data)}
          onChange={(value) => setFilter('district', value)}
          className="w-52"
        />
        <div className="py-0.5">
          <StatusFilter
            value={status}
            statuses={inDistrict?.map((vehicle) => vehicle.status)}
            onChange={(value) => setFilter('status', value ?? '')}
          />
        </div>
        {(status || districtId) && (
          <button
            type="button"
            onClick={() => {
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

      <div className={`mt-6 ${panelClass}`}>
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
              className={`hidden px-5 py-3 text-[13px] text-muted-foreground md:grid ${rowGrid}`}
            >
              <span>Vehicle</span>
              <span>Type</span>
              <span>Status</span>
              <span>District</span>
              <span className="text-right">Battery</span>
            </div>
            <ul>
              {vehicles.data.items.map((vehicle) => (
                <li
                  key={vehicle.id}
                  className="border-t border-border first:border-t-0 md:first:border-t"
                >
                  <VehicleRow vehicle={vehicle} home={homeOf(vehicle)} />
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

function VehicleRow({ vehicle, home }: { vehicle: VehicleResponse; home: string }) {
  const to = `/vehicles/${vehicle.id}`
  const opening = useViewTransitionState(to)
  return (
    <Link viewTransition to={to} className={`px-4 py-3 text-[15px] md:px-5 ${rowGrid} ${rowClass}`}>
      <span className="flex min-w-0 items-center gap-3.5">
        <VehicleBadge
          kind={vehicle.kind}
          status={vehicle.status}
          transitionName={opening ? 'vehicle-icon' : undefined}
        />
        <span className="min-w-0">
          <span className="block truncate font-medium">
            <span className="md:hidden">
              {kindNames[vehicle.kind]} {shortRef(vehicle.externalRef)}
            </span>
            <span className="hidden md:inline">{vehicle.externalRef}</span>
          </span>
          <span className="block truncate text-[13px] text-muted-foreground md:hidden">
            {capitalize(vehicle.status)}
            {home && `, ${home}`}
          </span>
        </span>
      </span>
      <span className="hidden text-muted-foreground md:block">{kindNames[vehicle.kind]}</span>
      <span className="hidden md:block">{capitalize(vehicle.status)}</span>
      <span className="hidden truncate text-muted-foreground md:block">{home}</span>
      <span className="justify-self-end">
        <BatteryLevel value={vehicle.latestState?.battery} />
      </span>
    </Link>
  )
}
