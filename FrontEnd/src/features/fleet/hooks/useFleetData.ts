import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  createDistrict,
  getAllVehicles,
  getDistricts,
  getFleetMetrics,
  getFleetSummary,
  getVehicle,
  restoreVehicleActive,
  getVehicleHistory,
  getVehicles,
  type VehicleFilters,
  type CreateDistrictRequest,
} from '@/features/fleet/api/fleetApi'
import { queryKeys } from '@/shared/api/queryKeys'
import type { DistrictResponse, VehicleResponse } from '@/shared/types/contracts'

const LIVE_REFRESH_MS = 15_000
const LARGE_FLEET = 500

export function useVehicles(filters: VehicleFilters) {
  return useQuery({
    queryKey: queryKeys.vehicles(filters),
    queryFn: () => getVehicles(filters),
    refetchInterval: LIVE_REFRESH_MS * 2,
  })
}

/** Every vehicle with its last reading. Large fleets take many requests, so they refresh less. */
export function useVehicleKinds() {
  return useQuery({
    queryKey: queryKeys.vehicleKinds(),
    queryFn: getAllVehicles,
    refetchInterval: ({ state }) =>
      (state.data?.length ?? 0) > LARGE_FLEET ? LIVE_REFRESH_MS * 8 : LIVE_REFRESH_MS,
  })
}

export function useVehicle(id: string) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: queryKeys.vehicle(id),
    queryFn: () => getVehicle(id),
    // The fleet list usually has this vehicle already, so its page opens without a loading step.
    placeholderData: () =>
      queryClient
        .getQueryData<VehicleResponse[]>(queryKeys.vehicleKinds())
        ?.find((vehicle) => vehicle.id === id),
    enabled: Boolean(id),
    refetchInterval: LIVE_REFRESH_MS,
  })
}

export function useVehicleHistory(id: string, days: number) {
  return useQuery({
    queryKey: queryKeys.vehicleHistory(id, days),
    queryFn: () => getVehicleHistory(id, days),
    enabled: Boolean(id),
    refetchInterval: 60_000,
  })
}

const byName = (districts: DistrictResponse[]) =>
  districts.toSorted((left, right) => left.name.localeCompare(right.name))

export function useDistricts() {
  return useQuery({ queryKey: queryKeys.districts(), queryFn: getDistricts, select: byName })
}

/** Battery history for the last 24 hours. */
export function useFleetMetrics() {
  return useQuery({ queryKey: queryKeys.fleetMetrics(), queryFn: getFleetMetrics })
}

export function useFleetSummary() {
  return useQuery({
    queryKey: queryKeys.fleetSummary(),
    queryFn: getFleetSummary,
    refetchInterval: LIVE_REFRESH_MS * 2,
  })
}

/** Everything that shows a vehicle's status, for actions that change it. */
export function invalidateFleetStatus(client: QueryClient) {
  return Promise.all(
    [
      queryKeys.alerts(),
      queryKeys.fleetSummary(),
      queryKeys.vehicleKinds(),
      ['vehicles'],
      ['vehicle'],
    ].map((queryKey) => client.invalidateQueries({ queryKey })),
  )
}

export function useCreateDistrict() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CreateDistrictRequest) => createDistrict(request),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: queryKeys.districts() }),
  })
}

export function useRestoreVehicleActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: restoreVehicleActive,
    onSuccess: () => invalidateFleetStatus(queryClient),
  })
}
