import { useMutation, useQueryClient } from '@tanstack/react-query'
import { triggerOutage } from '@/features/map/api/scenarioApi'
import { queryKeys } from '@/shared/api/queryKeys'

export function useTriggerOutage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: triggerOutage,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.alerts() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.fleetSummary() }),
        queryClient.invalidateQueries({ queryKey: ['vehicles'] }),
        queryClient.invalidateQueries({ queryKey: ['district-vehicles'] }),
      ])
    },
  })
}
