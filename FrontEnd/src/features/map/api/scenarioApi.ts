import { apiRequest } from '@/shared/api/http'
import {
  OutageScenarioRequestSchema,
  OutageScenarioResponseSchema,
  type OutageScenarioRequest,
  type OutageScenarioResponse,
} from '@/shared/types/contracts'

export function triggerOutage(request: OutageScenarioRequest): Promise<OutageScenarioResponse> {
  const body = OutageScenarioRequestSchema.parse(request)
  return apiRequest('/scenarios/outage', OutageScenarioResponseSchema, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}
