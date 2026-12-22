import { apiRequest } from '@/shared/api/http'
import { getAllPages } from '@/shared/api/pages'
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

/**
 * Start of a history window that ends now. The server closes the window at its own clock and rejects
 * more than seven days, so `to` is left out and the start keeps a minute of slack.
 */
function daysAgo(days: number) {
  return new Date(Date.now() - days * 86_400_000 + 60_000).toISOString()
}

export function getVehicles(
  filters: VehicleFilters = {},
): Promise<{ items: VehicleResponse[]; nextCursor: string | null }> {
  const params = new URLSearchParams({ limit: String(filters.limit ?? 50) })
  if (filters.status) params.set('status', filters.status)
  if (filters.district) params.set('district', filters.district)
  if (filters.cursor) params.set('cursor', filters.cursor)
  return apiRequest(`/vehicles?${params}`, pageResponseSchema(VehicleResponseSchema))
}

export function getAllVehicles(): Promise<VehicleResponse[]> {
  return getAllPages((cursor) => getVehicles({ limit: 100, cursor }))
}

export function getVehicle(id: string): Promise<VehicleResponse> {
  return apiRequest(`/vehicles/${encodeURIComponent(id)}`, VehicleResponseSchema)
}

export function getVehicleHistory(id: string, days: number): Promise<VehicleHistoryResponse> {
  const params = new URLSearchParams({ from: daysAgo(days) })
  return apiRequest(
    `/vehicles/${encodeURIComponent(id)}/history?${params}`,
    VehicleHistoryResponseSchema,
  )
}

export function getDistricts(): Promise<DistrictResponse[]> {
  return getAllPages((cursor) => {
    const params = new URLSearchParams({ limit: '100' })
    if (cursor) params.set('cursor', cursor)
    return apiRequest(`/districts?${params}`, pageResponseSchema(DistrictResponseSchema))
  })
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

export function getFleetMetrics(): Promise<FleetMetricsResponse> {
  const params = new URLSearchParams({ from: daysAgo(1) })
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
