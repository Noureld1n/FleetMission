import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { List, MapPin, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/buttonVariants'
import { useAuthStore } from '@/features/auth/store/authStore'
import { VehicleBadge } from '@/features/fleet/components/VehicleBadge'
import {
  useCreateDistrict,
  useDistricts,
  useVehicleKinds,
} from '@/features/fleet/hooks/useFleetData'
import { kindNames } from '@/features/fleet/lib/labels'
import { parseBoundary } from '@/features/fleet/lib/boundary'
import { ApiError } from '@/shared/api/http'
import { plural } from '@/shared/lib/format'
import { EmptyState, ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import { fieldClass, panelClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { useToast } from '@/shared/ui/useToast'

const MAX_BADGES = 12

export function DistrictsPage() {
  const canCreate = useAuthStore((state) => state.user?.role === 'operator')
  const districts = useDistricts()
  const vehicles = useVehicleKinds()
  const [creating, setCreating] = useState(false)
  const items = districts.data

  return (
    <section>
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
              <Plus strokeWidth={2.5} />
              New district
            </Button>
          )
        }
      />
      {/* Unmounting the form on close is what clears it. */}
      {creating && <DistrictForm onDone={() => setCreating(false)} />}

      <div className={`mt-6 ${panelClass}`}>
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
          <ul>
            {districts.data.map((district) => {
              const based = vehicles.data
                ?.filter((vehicle) => vehicle.homeDistrictId === district.id && !vehicle.retiredAt)
                .sort((left, right) => left.externalRef.localeCompare(right.externalRef))
              return (
                <li
                  key={district.id}
                  className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-border px-4 py-3.5 first:border-t-0 md:px-5"
                >
                  <div className="min-w-0 basis-48">
                    <h3 className="truncate text-[15px] font-medium">{district.name}</h3>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      {based ? plural(based.length, 'vehicle') : 'Vehicles are loading'}
                    </p>
                  </div>
                  <ul className="flex min-h-9 grow flex-wrap items-center gap-2.5">
                    {based?.slice(0, MAX_BADGES).map((vehicle) => (
                      <li key={vehicle.id}>
                        <Link
                          viewTransition
                          to={`/vehicles/${vehicle.id}`}
                          title={`${vehicle.externalRef}, ${vehicle.status}`}
                          aria-label={`${kindNames[vehicle.kind]} ${vehicle.externalRef}, ${vehicle.status}`}
                          className="block rounded-full transition-transform outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                          <VehicleBadge kind={vehicle.kind} status={vehicle.status} />
                        </Link>
                      </li>
                    ))}
                    {based && based.length > MAX_BADGES && (
                      <li className="text-[13px] text-muted-foreground">
                        {based.length - MAX_BADGES} more
                      </li>
                    )}
                  </ul>
                  <div className="flex gap-2">
                    <Link
                      viewTransition
                      to={`/vehicles?district=${district.id}`}
                      aria-label={`List the vehicles in ${district.name}`}
                      className={buttonVariants({ variant: 'outline' })}
                    >
                      <List />
                      List
                    </Link>
                    <Link
                      viewTransition
                      to={`/map?district=${district.id}`}
                      aria-label={`Show ${district.name} on the map`}
                      className={buttonVariants({ variant: 'outline' })}
                    >
                      <MapPin />
                      Map
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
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
