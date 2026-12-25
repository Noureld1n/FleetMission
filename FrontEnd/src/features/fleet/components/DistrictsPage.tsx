import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOutageDistricts } from '@/features/alerts/hooks/useAlerts'
import { useAuthStore } from '@/features/auth/store/authStore'
import { BatteryLevel } from '@/features/fleet/components/BatteryLevel'
import { VehicleBadge } from '@/features/fleet/components/VehicleBadge'
import {
  useCreateDistrict,
  useDistricts,
  useVehicleKinds,
} from '@/features/fleet/hooks/useFleetData'
import { kindNames, shortRef } from '@/features/fleet/lib/labels'
import { parseBoundary } from '@/features/fleet/lib/boundary'
import { ApiError } from '@/shared/api/http'
import { plural } from '@/shared/lib/format'
import { EmptyState, ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import type { DistrictResponse, VehicleResponse, VehicleStatus } from '@/shared/types/contracts'
import { fieldClass, pageClass, panelClass, textButtonClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { useToast } from '@/shared/ui/useToast'

const MAX_BADGES = 8
const rowGrid =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 md:grid-cols-[8.5rem_minmax(7rem,1fr)_7.5rem_8.5rem_5rem] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_11rem_16rem_6rem]'

export function DistrictsPage() {
  const canCreate = useAuthStore((state) => state.user?.role === 'operator')
  const districts = useDistricts()
  const vehicles = useVehicleKinds()
  const outages = useOutageDistricts()
  const [creating, setCreating] = useState(false)
  const items = districts.data

  return (
    <section className={pageClass}>
      <PageHeading
        title={
          !items
            ? 'Districts'
            : items.length
              ? `Your fleet serves ${plural(items.length, 'district')}`
              : 'No districts yet'
        }
        action={
          canCreate &&
          !creating && (
            <Button onClick={() => setCreating(true)}>
              <Plus />
              New district
            </Button>
          )
        }
      />
      {/* Unmounting the form on close is what clears it. */}
      {creating && <DistrictForm onDone={() => setCreating(false)} />}

      <div className="mt-6">
        {districts.isPending ? (
          <RowsSkeleton rows={3} label="Loading districts" />
        ) : districts.isError ? (
          <ErrorState
            title="Districts could not load"
            description="The district list did not arrive."
            onRetry={() => void districts.refetch()}
          />
        ) : districts.data.length === 0 ? (
          <EmptyState
            title="Nothing to show"
            description={
              canCreate
                ? 'Create a district to group vehicles by the area they serve.'
                : 'Districts appear here once an operator creates them.'
            }
          />
        ) : (
          <>
            {vehicles.isError && !vehicles.data && (
              <ErrorState
                title="Vehicles could not load"
                description="Districts are listed without their vehicles and condition."
                onRetry={() => void vehicles.refetch()}
              />
            )}
            <div
              aria-hidden="true"
              className={`hidden px-3 pb-2 text-[13px] text-muted-foreground md:grid ${rowGrid}`}
            >
              <span>District</span>
              <span>Vehicles</span>
              <span>Condition</span>
              <span>Lowest battery</span>
            </div>
            <ul className="border-t border-border">
              {districts.data.map((district) => (
                <DistrictRow
                  key={district.id}
                  district={district}
                  outage={outages.has(district.id)}
                  failed={vehicles.isError}
                  vehicles={vehicles.data?.filter(
                    (vehicle) => vehicle.homeDistrictId === district.id && !vehicle.retiredAt,
                  )}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}

function DistrictRow({
  district,
  outage,
  failed,
  vehicles,
}: {
  district: DistrictResponse
  outage: boolean
  failed: boolean
  /** Undefined while they load or when they could not. */
  vehicles?: VehicleResponse[]
}) {
  const based = vehicles?.toSorted((left, right) =>
    left.externalRef.localeCompare(right.externalRef),
  )
  const levels = based?.flatMap((vehicle) => vehicle.latestState?.battery ?? []) ?? []
  const count = (status: VehicleStatus) =>
    based?.filter((vehicle) => vehicle.status === status).length ?? 0
  const trouble = [
    outage && 'Outage',
    count('fault') > 0 && `${count('fault')} fault`,
    count('offline') > 0 && `${count('offline')} offline`,
  ].filter(Boolean)
  const condition = !based
    ? failed
      ? 'Unknown'
      : 'Loading'
    : trouble.length
      ? trouble.join(', ')
      : based.length
        ? 'In service'
        : 'No vehicles'
  const tone =
    outage || count('fault') ? 'text-fault' : trouble.length ? 'text-lamp' : 'text-muted-foreground'

  return (
    <li className={`relative border-b border-border px-3 py-2.5 ${rowGrid}`}>
      <h3 className="min-w-0 truncate text-[15px] font-medium">{district.name}</h3>
      <ul className="order-last flex flex-wrap items-center gap-2 md:order-none">
        {based?.slice(0, MAX_BADGES).map((vehicle) => (
          <li key={vehicle.id}>
            <Link
              viewTransition
              to={`/vehicles/${vehicle.id}`}
              title={`${shortRef(vehicle.externalRef)}, ${vehicle.status}`}
              aria-label={`${kindNames[vehicle.kind]} ${vehicle.externalRef}, ${vehicle.status}`}
              className="block rounded-full outline-none hover:ring-2 hover:ring-foreground/50 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <VehicleBadge kind={vehicle.kind} status={vehicle.status} className="size-8" />
            </Link>
          </li>
        ))}
        {based && based.length > MAX_BADGES && (
          <li className="text-[13px] text-muted-foreground">{based.length - MAX_BADGES} more</li>
        )}
      </ul>
      <span className={`text-right text-[15px] md:text-left ${tone}`}>{condition}</span>
      <span className="hidden md:block">
        {levels.length > 0 && <BatteryLevel value={Math.min(...levels)} wide />}
      </span>
      <div className="order-last flex justify-end gap-4">
        <Link
          viewTransition
          to={`/vehicles?district=${district.id}`}
          aria-label={`List the vehicles in ${district.name}`}
          className={textButtonClass}
        >
          List
        </Link>
        <Link
          viewTransition
          to={`/map?district=${district.id}`}
          aria-label={`Show ${district.name} on the map`}
          className={textButtonClass}
        >
          Map
        </Link>
      </div>
    </li>
  )
}

function DistrictForm({ onDone }: { onDone: () => void }) {
  const createDistrict = useCreateDistrict()
  const toast = useToast()
  const nextKey = useRef(3)
  const [name, setName] = useState('')
  const [points, setPoints] = useState(() =>
    [0, 1, 2].map((key) => ({ key, longitude: '', latitude: '' })),
  )
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) {
      setError('Enter a name for the district.')
      return
    }
    const boundary = parseBoundary(points)
    if ('error' in boundary) {
      setError(boundary.error)
      return
    }
    setError('')
    try {
      const created = await createDistrict.mutateAsync({
        name: name.trim(),
        boundary: { type: 'Polygon', coordinates: [boundary.ring] },
      })
      toast({ kind: 'success', title: 'District created', description: created.name })
      onDone()
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : 'The district could not be created. Try again.',
      )
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className={`mt-6 grid max-w-xl gap-6 p-5 sm:p-6 ${panelClass}`}
    >
      <div className="grid gap-2">
        <label htmlFor="district-name" className="text-[15px] font-medium">
          District name
        </label>
        <input
          id="district-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={120}
          autoFocus
          className={fieldClass}
        />
      </div>
      <fieldset>
        <legend className="text-[15px] font-medium">Corners</legend>
        <p className="mt-1 text-[13px] text-muted-foreground">
          At least three, in order around the edge. The last one joins back to the first.
        </p>
        <div className="mt-3 grid gap-2">
          {points.map((point, index) => (
            <div
              key={point.key}
              className="grid grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1fr)_2.25rem] items-center gap-2"
            >
              <span className="text-[13px] text-muted-foreground tabular-nums">{index + 1}</span>
              {(['longitude', 'latitude'] as const).map((axis) => (
                <input
                  key={axis}
                  aria-label={`Corner ${index + 1} ${axis}`}
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={point[axis]}
                  onChange={(event) =>
                    setPoints((current) =>
                      current.map((entry) =>
                        entry.key === point.key ? { ...entry, [axis]: event.target.value } : entry,
                      ),
                    )
                  }
                  placeholder={axis === 'longitude' ? 'Longitude' : 'Latitude'}
                  className={fieldClass}
                />
              ))}
              {points.length > 3 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-label={`Remove corner ${index + 1}`}
                  onClick={() =>
                    setPoints((current) => current.filter((entry) => entry.key !== point.key))
                  }
                >
                  <X />
                </Button>
              )}
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          className="mt-3"
          onClick={() =>
            setPoints((current) => [
              ...current,
              { key: nextKey.current++, longitude: '', latitude: '' },
            ])
          }
        >
          Add corner
        </Button>
      </fieldset>
      {error && (
        <p role="alert" className="text-[15px] text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" disabled={createDistrict.isPending}>
          {createDistrict.isPending ? 'Creating…' : 'Create district'}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone} disabled={createDistrict.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
