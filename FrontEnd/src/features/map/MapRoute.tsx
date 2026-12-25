import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { useOutageDistricts } from '@/features/alerts/hooks/useAlerts'
import { useAuthStore } from '@/features/auth/store/authStore'
import { BatteryLevel } from '@/features/fleet/components/BatteryLevel'
import { VehicleBadge } from '@/features/fleet/components/VehicleBadge'
import {
  useDistricts,
  useRestoreVehicleActive,
  useVehicleKinds,
} from '@/features/fleet/hooks/useFleetData'
import { districtOptions, kindNames, shortRef } from '@/features/fleet/lib/labels'
import NightMap from '@/features/map/components/NightMap'
import { useTriggerOutage } from '@/features/map/hooks/useScenario'
import { mergeVehicles, type MapVehicle } from '@/features/map/lib/mapData'
import { useMapStore } from '@/features/map/store/mapStore'
import { useRealtimeStore } from '@/features/realtime/store/realtimeStore'
import { ApiError } from '@/shared/api/http'
import { capitalize, formatElapsed, plural } from '@/shared/lib/format'
import { VehicleStatusSchema } from '@/shared/types/contracts'
import { SelectField, StatusFilter } from '@/shared/ui/Controls'
import { ConfirmDialog, ErrorState } from '@/shared/ui/Feedback'
import { sectionHeadingClass, textButtonClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { StatusDot } from '@/shared/ui/StatusDot'
import { useMediaQuery } from '@/shared/ui/useMediaQuery'
import { useToast } from '@/shared/ui/useToast'

/** The floating panel, its margin and a little air. */
const PANEL_INSET = 336

export default function MapRoute() {
  const [params, setParams] = useSearchParams()
  const districtId = params.get('district') ?? undefined
  const status = VehicleStatusSchema.safeParse(params.get('status')).data
  const [fitRequest, setFitRequest] = useState(0)
  // With the floating panel the page does not scroll, so the wheel can zoom the map directly.
  const floating = useMediaQuery('(min-width: 1024px)')
  const vehicles = useVehicleKinds()
  const districts = useDistricts()
  const outages = useOutageDistricts()
  const canAct = useAuthStore((state) => state.user?.role === 'operator')
  const mapStatus = useRealtimeStore((state) => state.mapStatus)
  const selectedId = useMapStore((state) => state.selectedVehicleId)
  const setSelected = useMapStore((state) => state.setSelectedVehicle)
  const live = useMapStore((state) => state.vehicles)
  const lastError = useMapStore((state) => state.lastError)
  const setLastError = useMapStore((state) => state.setLastError)

  const district = districts.data?.find(({ id }) => id === districtId)
  // Counts use the same merged data as the dots, so a button never promises a vehicle the map hides.
  const placed = new Map(
    mergeVehicles(vehicles.data ?? [], live).map((vehicle) => [vehicle.id, vehicle]),
  )
  const inArea = (vehicles.data ?? [])
    .filter(
      (vehicle) => !vehicle.retiredAt && (!districtId || vehicle.homeDistrictId === districtId),
    )
    .map((vehicle) => ({ ...vehicle, status: placed.get(vehicle.id)?.status ?? vehicle.status }))
  const matching = status ? inArea.filter((vehicle) => vehicle.status === status) : inArea
  const unplaced = matching.filter((vehicle) => !placed.has(vehicle.id)).length
  const selected = placed.get(selectedId ?? '')

  function setFilter(name: 'district' | 'status', value: string | undefined) {
    // The address itself, because the hook's copy lags behind when two changes come close together.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true, preventScrollReset: true })
  }

  const place = district ? ` in ${district.name}` : ''
  const headline = !vehicles.data
    ? 'Live map'
    : `${plural(matching.length, status ? `${status} vehicle` : 'vehicle')}${place}`

  return (
    <div className="relative -mx-4 -mt-6 grid sm:-mx-8 lg:-mt-8 lg:-mb-16 lg:block lg:h-svh">
      <div className="contents lg:absolute lg:top-4 lg:left-4 lg:z-10 lg:block lg:max-h-[calc(100%-2rem)] lg:w-80 lg:overflow-y-auto lg:rounded-2xl lg:border lg:border-border lg:bg-popover lg:p-5 lg:shadow-[0_12px_32px_rgb(0_0_0/45%)]">
        <div className="px-4 py-6 sm:px-8 lg:p-0">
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

          <div className="mt-5">
            <SelectField
              label="District"
              hideLabel
              value={district?.id ?? ''}
              options={districtOptions(districts.data)}
              onChange={(value) => setFilter('district', value)}
              className="w-full"
            />
          </div>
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
          <div className="mt-3">
            <StatusFilter
              value={status}
              statuses={inArea.map((vehicle) => vehicle.status)}
              onChange={(value) => setFilter('status', value)}
            />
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
                onClick={() => setParams({}, { replace: true, preventScrollReset: true })}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        <div className="order-last grid gap-6 px-4 py-6 sm:px-8 lg:order-none lg:px-0 lg:pt-3 lg:pb-0">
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
      <div className="h-[60svh] lg:absolute lg:inset-0 lg:h-auto">
        <NightMap
          label="Live map of the fleet"
          status={status}
          districtId={district?.id}
          selectedId={selectedId}
          onSelect={setSelected}
          fitRequest={fitRequest}
          cooperative={!floating}
          inset={floating ? PANEL_INSET : 0}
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
      <p className="border-t border-border pt-5 text-[15px] text-muted-foreground">
        Select a vehicle on the map to see its battery, speed and status.
      </p>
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
      <div className="flex items-center justify-between gap-4">
        <h3 id="selected-heading" className={`flex items-center gap-3 ${sectionHeadingClass}`}>
          {record && <VehicleBadge kind={record.kind} status={status} className="size-10" />}
          <span>
            {record ? shortRef(record.externalRef) : name}
            {record && (
              <span className="block text-[13px] font-normal text-muted-foreground">
                {kindNames[record.kind]}
              </span>
            )}
          </span>
        </h3>
        <button type="button" onClick={onClear} className={`${textButtonClass} min-h-6`}>
          Deselect
        </button>
      </div>
      <dl className="mt-3 flex justify-between gap-x-4 text-[15px]">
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
            <BatteryLevel value={battery} />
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
        <Link viewTransition to={`/vehicles/${id}`} className={textButtonClass}>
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
      <h3 id="outage-heading" className={sectionHeadingClass}>
        Outage drill
      </h3>
      <p className="mt-2 text-[15px] text-muted-foreground">
        {!district
          ? 'Choose a district to simulate an outage there.'
          : running
            ? `${district.name} already has an open outage alert.`
            : `Simulate an outage in ${district.name}.`}
      </p>
      {district && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <SelectField
            label="Duration"
            value={String(minutes)}
            onChange={(value) => setMinutes(Number(value))}
            options={[1, 2, 5, 15].map((value) => ({
              value: String(value),
              label: plural(value, 'minute'),
            }))}
            className="w-36"
          />
          <Button
            variant="destructive"
            onClick={() => {
              setError('')
              setConfirming(true)
            }}
          >
            Start outage
          </Button>
        </div>
      )}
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
