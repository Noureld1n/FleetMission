import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  acknowledgeAlert,
  getAlerts,
  resolveAlert,
  type AlertFilters,
} from '@/features/alerts/api/alertApi'
import { queryKeys } from '@/shared/api/queryKeys'

export function useAlerts(filters: AlertFilters = { limit: 6 }) {
  return useQuery({ queryKey: queryKeys.alerts(filters), queryFn: () => getAlerts(filters) })
}

function useAlertTransition<T>(mutationFn: (id: string) => Promise<T>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.alerts() })
      await queryClient.invalidateQueries({ queryKey: queryKeys.fleetSummary() })
    },
  })
}

export function useAcknowledgeAlert() {
  return useAlertTransition(acknowledgeAlert)
}

export function useResolveAlert() {
  return useAlertTransition(resolveAlert)
}
