import { useMutation, useQueryClient } from '@tanstack/react-query'
import { triggerOutage } from '@/features/map/api/scenarioApi'
import { invalidateFleetStatus } from '@/features/fleet/hooks/useFleetData'

export function useTriggerOutage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: triggerOutage,
    onSuccess: () => invalidateFleetStatus(queryClient),
  })
}
