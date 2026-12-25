import { BatteryLow, WifiOff, ZapOff } from 'lucide-react'
import { severityPaint } from '@/features/alerts/lib/alertText'
import type { AlertResponse } from '@/shared/types/contracts'

const icons = { low_battery: BatteryLow, vehicle_offline: WifiOff, district_outage: ZapOff }

export function AlertIcon({ alert }: { alert: AlertResponse }) {
  const Icon = icons[alert.kind]
  return (
    <Icon
      className={`mt-0.5 size-[18px] shrink-0 ${severityPaint[alert.severity]}`}
      strokeWidth={1.75}
      aria-hidden="true"
    />
  )
}
