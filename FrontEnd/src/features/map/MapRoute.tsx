import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { useOutageDistricts } from '@/features/alerts/hooks/useAlerts'
import { useAuthStore } from '@/features/auth/store/authStore'
import {
  useDistricts,
  useRestoreVehicleActive,
  useVehicleKinds,
} from '@/features/fleet/hooks/useFleetData'
import { kindNames, shortRef } from '@/features/fleet/lib/labels'
import NightMap from '@/features/map/components/NightMap'
import { useTriggerOutage } from '@/features/map/hooks/useScenario'
import { mergeVehicles, type MapVehicle } from '@/features/map/lib/mapData'
import { useMapStore } from '@/features/map/store/mapStore'
import { useRealtimeStore } from '@/features/realtime/store/realtimeStore'
import { ApiError } from '@/shared/api/http'
import { capitalize, formatElapsed, plural } from '@/shared/lib/format'
import { VehicleStatusSchema, type VehicleStatus } from '@/shared/types/contracts'
import { ConfirmDialog, ErrorState } from '@/shared/ui/Feedback'
import { fieldClass, labelClass, textButtonClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { StatusDot } from '@/shared/ui/StatusDot'
import { useToast } from '@/shared/ui/useToast'

const statusOrder: VehicleStatus[] = ['active', 'idle', 'charging', 'offline', 'fault']
// Beside the panel the page does not scroll, so the wheel can zoom the map directly.
const besidePanel = window.matchMedia('(min-width: 1024px)').matches

export default function MapRoute() {
  const [params, setParams] = useSearchParams()
  const districtId = params.get('district') ?? undefined
  const status = VehicleStatusSchema.safeParse(params.get('status')).data
  const [fitRequest, setFitRequest] = useState(0)
  const vehicles = useVehicleKinds()
  const districts = useDistricts()
  const outages = useOutageDistricts()
  const canAct = useAuthStore((state) => state.user?.role === 'operator')
  const mapStatus = useRealtimeStore((state) => state.mapStatus)
  const selectedId = useMapStore((state) => state.selectedVehicleId)
  const setSelected = useMapStore((state) => state.setSelectedVehicle)
  const selectedUpdate = useMapStore((state) => state.vehicles[state.selectedVehicleId ?? ''])
  const lastError = useMapStore((state) => state.lastError)
  const setLastError = useMapStore((state) => state.setLastError)

  const district = districts.data?.find(({ id }) => id === districtId)
  const inArea = (vehicles.data ?? []).filter(
    (vehicle) => !vehicle.retiredAt && (!districtId || vehicle.homeDistrictId === districtId),
  )
  const matching = status ? inArea.filter((vehicle) => vehicle.status === status) : inArea
  const unplaced = matching.filter((vehicle) => vehicle.latestState?.lat == null).length
  const selectedRecord = vehicles.data?.find(({ id }) => id === selectedId)
  const selected = mergeVehicles(
    selectedRecord ? [selectedRecord] : [],
    selectedUpdate ? { [selectedUpdate.vehicleId]: selectedUpdate } : {},
  ).at(0)

  function setFilter(name: 'district' | 'status', value: string | undefined) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(name, value)
        else next.delete(name)
        return next
      },
      { replace: true },
    )
  }

  const place = district ? ` in ${district.name}` : ''
  const headline = !vehicles.data
    ? 'Live map'
    : `${plural(matching.length, status ? `${status} vehicle` : 'vehicle')}${place}`

  return (
    <div className="relative left-1/2 -mt-8 grid w-screen max-w-[100vw] -translate-x-1/2 lg:-mb-16 lg:h-[calc(100svh-3.5rem-1px)] lg:grid-cols-[25rem_minmax(0,1fr)]">
      <div className="contents lg:block lg:overflow-y-auto lg:border-r lg:border-border lg:px-8 lg:py-8">
        <div className="px-4 py-7 sm:px-8 lg:p-0">
          <PageHeading title={headline} />
          {mapStatus !== 'live' && mapStatus !== 'standby' && (
            <p className="mt-3 text-[15px] text-lamp" role="status">
              Live positions are connecting. Until then the map updates every few seconds.
            </p>
          )}
          {lastError && (
            <p role="alert" className="mt-3 text-[15px] text-lamp">
              {lastError}{' '}
              <button
                type="button"
                onClick={() => setLastError(null)}
                className="underline underline-offset-4"
              >
                Dismiss
              </button>
            </p>
          )}
          {vehicles.isError && (
            <ErrorState
              title="Vehicles could not load"
              description="Only vehicles that are reporting right now can be shown."
              onRetry={() => void vehicles.refetch()}
            />
          )}
          {unplaced > 0 && (
            <p className="mt-3 text-[13px] text-muted-foreground">
              {plural(unplaced, 'vehicle has', 'vehicles have')} not reported a position yet.
            </p>
          )}

          <label className={`mt-6 ${labelClass}`}>
            District
            <select
              value={district?.id ?? ''}
              onChange={(event) => setFilter('district', event.target.value)}
              className={fieldClass}
            >
              <option value="">All districts</option>
              {districts.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {districts.isError && (
            <p className="mt-2 text-[13px] text-lamp">
              Districts could not load.{' '}
              <button
                type="button"
                onClick={() => void districts.refetch()}
                className="underline underline-offset-4"
              >
                Try again
              </button>
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Show only one status">
            {statusOrder.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={status === value}
                onClick={() => setFilter('status', status === value ? undefined : value)}
                className="flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-[14px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:text-foreground"
              >
                <StatusDot status={value} />
                {capitalize(value)}
                <span className="font-semibold text-foreground tabular-nums">
                  {inArea.filter((vehicle) => vehicle.status === value).length}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-5">
            <button
              type="button"
              className={textButtonClass}
              onClick={() => setFitRequest((count) => count + 1)}
            >
              Reset view
            </button>
            {(status || districtId) && (
              <button
                type="button"
                className={textButtonClass}
                onClick={() => setParams({}, { replace: true })}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        <div className="order-last grid gap-8 px-4 py-8 sm:px-8 lg:order-none lg:px-0 lg:pb-0">
          <SelectedVehicle
            vehicle={selected}
            canRestore={canAct}
            onClear={() => setSelected(null)}
          />
          {canAct && (
            <OutageControl district={district} running={outages.has(district?.id ?? '')} />
          )}
        </div>
      </div>
      <div className="h-[60svh] lg:h-full">
        <NightMap
          label="Live map of the fleet"
          status={status}
          districtId={district?.id}
          selectedId={selectedId}
          onSelect={setSelected}
          fitRequest={fitRequest}
          cooperative={!besidePanel}
        />
      </div>
    </div>
  )
}

function SelectedVehicle({
  vehicle,
  canRestore,
  onClear,
}: {
  vehicle?: MapVehicle
  canRestore: boolean
  onClear: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const restore = useRestoreVehicleActive()
  const toast = useToast()

  if (!vehicle)
    return (
      <section aria-labelledby="selected-heading" className="border-t border-border pt-5">
        <h3 id="selected-heading" className="text-lg leading-tight font-semibold">
          Vehicle details
        </h3>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Select a vehicle on the map to see its battery, speed and status.
        </p>
      </section>
    )

  const { id, record, status, battery, speed, ts } = vehicle
  const name = record ? `${kindNames[record.kind]} ${shortRef(record.externalRef)}` : 'New vehicle'

  async function run() {
    setError('')
    try {
      await restore.mutateAsync(id)
      setConfirming(false)
      toast({ kind: 'success', title: 'Vehicle restored', description: `${name} is active again.` })
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : 'The vehicle could not be restored. Try again.',
      )
    }
  }

  return (
    <section aria-labelledby="selected-heading" className="border-t border-border pt-5">
      <div className="flex items-baseline justify-between gap-4">
        <h3 id="selected-heading" className="text-lg leading-tight font-semibold">
          {name}
        </h3>
        <button type="button" onClick={onClear} className={`${textButtonClass} min-h-6`}>
          Deselect
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-4 text-[15px]">
        <div>
          <dt className="text-[13px] text-muted-foreground">Status</dt>
          <dd className="mt-1 flex items-center gap-2 font-medium">
            <StatusDot status={status} />
            {capitalize(status)}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted-foreground">Battery</dt>
          <dd className="mt-1 font-medium tabular-nums">
            {battery == null ? 'Unknown' : `${battery}%`}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted-foreground">Speed</dt>
          <dd className="mt-1 font-medium tabular-nums">
            {speed == null ? 'Unknown' : `${Math.round(speed)} km/h`}
          </dd>
        </div>
      </dl>
      {ts && (
        <p className="mt-3 text-[13px] text-muted-foreground">Reported {formatElapsed(ts)} ago</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        {canRestore && status === 'fault' && (
          <Button
            onClick={() => {
              setError('')
              setConfirming(true)
            }}
          >
            Restore to active
          </Button>
        )}
        <Link to={`/vehicles/${id}`} className={textButtonClass}>
          Open history
        </Link>
      </div>
      <ConfirmDialog
        open={confirming}
        title={`Restore ${name} to active?`}
        description="This marks the vehicle active and resolves its outage alert. Its next reading may report a different status."
        confirmLabel={restore.isPending ? 'Restoring…' : 'Restore to active'}
        busy={restore.isPending}
        error={error}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void run()}
      />
    </section>
  )
}

function OutageControl({
  district,
  running,
}: {
  district?: { id: string; name: string }
  running: boolean
}) {
  const [minutes, setMinutes] = useState(2)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const trigger = useTriggerOutage()
  const toast = useToast()

  async function run() {
    if (!district) return
    setError('')
    try {
      const result = await trigger.mutateAsync({
        districtId: district.id,
        durationSeconds: minutes * 60,
      })
      setConfirming(false)
      toast({
        kind: 'error',
        title: `Outage started in ${district.name}`,
        description: `${plural(result.affectedVehicles, 'vehicle is', 'vehicles are')} marked as faulted.`,
      })
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : 'The outage could not be started. Try again.',
      )
    }
  }

  return (
    <section aria-labelledby="outage-heading" className="border-t border-border pt-5">
      <h3 id="outage-heading" className="text-lg leading-tight font-semibold">
        Outage drill
      </h3>
      <p className="mt-2 text-[15px] text-muted-foreground">
        {!district
          ? 'Choose a district above to simulate an outage there.'
          : running
            ? `${district.name} already has an open outage alert.`
            : `Simulate an outage in ${district.name}.`}
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className={labelClass}>
          Duration
          <select
            value={minutes}
            onChange={(event) => setMinutes(Number(event.target.value))}
            className={`${fieldClass} w-36`}
          >
            {[1, 2, 5, 15].map((value) => (
              <option key={value} value={value}>
                {plural(value, 'minute')}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="destructive"
          disabled={!district}
          onClick={() => {
            setError('')
            setConfirming(true)
          }}
        >
          Start outage
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        destructive
        title={`Start an outage in ${district?.name ?? 'this district'}?`}
        description={`Every vehicle based there is marked as faulted, critical alerts open, and the simulator is told to hold the outage for ${plural(minutes, 'minute')}. This screen cannot undo it in one step.`}
        confirmLabel={trigger.isPending ? 'Starting…' : 'Start outage'}
        busy={trigger.isPending}
        error={error}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void run()}
      />
    </section>
  )
}
