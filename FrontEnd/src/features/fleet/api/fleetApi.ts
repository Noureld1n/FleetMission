import { apiRequest } from '@/shared/api/http'
import {
  CreateDistrictRequestSchema,
  DistrictResponseSchema,
  FleetMetricsResponseSchema,
  FleetSummaryResponseSchema,
  RestoreVehicleResponseSchema,
  VehicleHistoryResponseSchema,
  VehicleResponseSchema,
  VehicleStatusSchema,
  pageResponseSchema,
  type DistrictResponse,
  type FleetMetricsResponse,
  type FleetSummaryResponse,
  type VehicleHistoryResponse,
  type VehicleResponse,
  type VehicleStatus,
} from '@/shared/types/contracts'
export type { VehicleStatus } from '@/shared/types/contracts'

export type VehicleFilters = {
  status?: VehicleStatus
  district?: string
  cursor?: string
  limit?: number
}
export type DateRange = { from: string; to: string }

export function getVehicles(
  filters: VehicleFilters = {},
): Promise<{ items: VehicleResponse[]; nextCursor: string | null }> {
  const params = new URLSearchParams({ limit: String(filters.limit ?? 50) })
  if (filters.status) params.set('status', filters.status)
  if (filters.district) params.set('district', filters.district)
  if (filters.cursor) params.set('cursor', filters.cursor)
  return apiRequest(`/vehicles?${params}`, pageResponseSchema(VehicleResponseSchema))
}

export async function getAllVehicles(): Promise<VehicleResponse[]> {
  const vehicles: VehicleResponse[] = []
  let cursor: string | undefined
  do {
    const page = await getVehicles({ limit: 100, cursor })
    vehicles.push(...page.items)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return vehicles
}

export async function getDistrictVehicles(districtId: string): Promise<VehicleResponse[]> {
  const items: VehicleResponse[] = []
  let cursor: string | undefined
  do {
    const page = await getVehicles({ district: districtId, limit: 100, cursor })
    items.push(...page.items)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return items
}

export function getVehicle(id: string): Promise<VehicleResponse> {
  return apiRequest(`/vehicles/${encodeURIComponent(id)}`, VehicleResponseSchema)
}

export function getVehicleHistory(id: string, range: DateRange): Promise<VehicleHistoryResponse> {
  const params = new URLSearchParams({ from: range.from, to: range.to })
  return apiRequest(
    `/vehicles/${encodeURIComponent(id)}/history?${params}`,
    VehicleHistoryResponseSchema,
  )
}

export function getDistricts(
  cursor?: string,
): Promise<{ items: DistrictResponse[]; nextCursor: string | null }> {
  const params = new URLSearchParams({ limit: '100' })
  if (cursor) params.set('cursor', cursor)
  return apiRequest(`/districts?${params}`, pageResponseSchema(DistrictResponseSchema))
}

export type CreateDistrictRequest = {
  name: string
  boundary: {
    type: 'Polygon'
    coordinates: Array<Array<{ longitude: number; latitude: number }>>
  }
}

export function createDistrict(request: CreateDistrictRequest): Promise<DistrictResponse> {
  const body = CreateDistrictRequestSchema.parse(request)
  return apiRequest('/districts', DistrictResponseSchema, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function getFleetMetrics(range: DateRange): Promise<FleetMetricsResponse> {
  const params = new URLSearchParams({ from: range.from, to: range.to })
  return apiRequest(`/metrics/fleet?${params}`, FleetMetricsResponseSchema)
}

export function getFleetSummary(): Promise<FleetSummaryResponse> {
  return apiRequest('/fleet/summary', FleetSummaryResponseSchema)
}

export function restoreVehicleActive(id: string): Promise<void> {
  return apiRequest(
    `/vehicles/${encodeURIComponent(id)}/restore-active`,
    RestoreVehicleResponseSchema,
    {
      method: 'POST',
    },
  )
}

export const vehicleStatuses = VehicleStatusSchema.options
