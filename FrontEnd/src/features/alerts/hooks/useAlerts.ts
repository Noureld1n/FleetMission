import { useMemo } from 'react'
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

/** Districts with an outage that nobody has resolved yet. */
export function useOutageDistricts() {
  const open = useAlerts({ limit: 100, status: 'open' })
  const acknowledged = useAlerts({ limit: 100, status: 'acknowledged' })
  return useMemo(
    () =>
      new Set(
        [...(open.data?.items ?? []), ...(acknowledged.data?.items ?? [])].flatMap((alert) =>
          alert.kind === 'district_outage' && alert.districtId ? [alert.districtId] : [],
        ),
      ),
    [acknowledged.data, open.data],
  )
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
