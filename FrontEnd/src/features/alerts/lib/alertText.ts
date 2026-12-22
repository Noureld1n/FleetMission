import { capitalize, formatElapsed } from '@/shared/lib/format'
import type { AlertResponse, AlertSeverity } from '@/shared/types/contracts'

const kindTitles: Record<AlertResponse['kind'], string> = {
  low_battery: 'Low battery',
  vehicle_offline: 'Vehicle stopped reporting',
  district_outage: 'District outage',
}

export const severityPaint: Record<AlertSeverity, string> = {
  critical: 'text-fault',
  warning: 'text-lamp',
  info: 'text-charge',
}

export function alertTitle(alert: AlertResponse) {
  const { message } = alert.detail
  return typeof message === 'string' && message.trim()
    ? capitalize(message.trim())
    : kindTitles[alert.kind]
}

export function alertLink(alert: AlertResponse) {
  if (alert.vehicleId) return `/vehicles/${alert.vehicleId}`
  if (alert.districtId) return `/map?district=${alert.districtId}`
  return '/alerts'
}

export function alertAge(alert: AlertResponse, now = Date.now()) {
  if (alert.status === 'resolved')
    return alert.resolvedAt ? `Resolved ${formatElapsed(alert.resolvedAt, now)} ago` : 'Resolved'
  const age = formatElapsed(alert.openedAt, now)
  return alert.status === 'acknowledged' ? `Acknowledged, open for ${age}` : `Open for ${age}`
}
