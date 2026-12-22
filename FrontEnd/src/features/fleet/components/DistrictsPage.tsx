import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/store/authStore'
import {
  useCreateDistrict,
  useDistricts,
  useVehicleKinds,
} from '@/features/fleet/hooks/useFleetData'
import { parseBoundary } from '@/features/fleet/lib/boundary'
import { ApiError } from '@/shared/api/http'
import { formatDate, plural } from '@/shared/lib/format'
import { EmptyState, ErrorState, RowsSkeleton } from '@/shared/ui/Feedback'
import { fieldClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { useToast } from '@/shared/ui/useToast'

const rowLink = 'underline underline-offset-4 hover:text-foreground'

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

      <div className="mt-6 border-t border-border">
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
              const based = vehicles.data?.filter(
                (vehicle) => vehicle.homeDistrictId === district.id && !vehicle.retiredAt,
              ).length
              return (
                <li
                  key={district.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-b border-border py-3"
                >
                  <div className="min-w-0">
                    <h3 className="truncate text-[15px] font-medium">{district.name}</h3>
                    <p className="mt-1 text-[13px] text-muted-foreground">
                      {plural(
                        Math.max(0, (district.boundary.coordinates[0]?.length ?? 1) - 1),
                        'corner',
                      )}
                      , added {formatDate(district.createdAt)}
                    </p>
                  </div>
                  <p className="flex gap-6 text-[15px] text-muted-foreground">
                    <Link to={`/vehicles?district=${district.id}`} className={rowLink}>
                      {based == null ? 'Vehicles' : plural(based, 'vehicle')}
                    </Link>
                    <Link
                      to={`/map?district=${district.id}`}
                      aria-label={`Show ${district.name} on the map`}
                      className={rowLink}
                    >
                      Show on map
                    </Link>
                  </p>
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
      className="mt-6 grid max-w-xl gap-6 border-t border-border pt-6"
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
