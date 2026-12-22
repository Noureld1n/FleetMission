import { BatteryLow, WifiOff, ZapOff } from 'lucide-react'
import type { AlertResponse, AlertSeverity } from '@/shared/types/contracts'

const icons = { low_battery: BatteryLow, vehicle_offline: WifiOff, district_outage: ZapOff }
const paint: Record<AlertSeverity, string> = {
  critical: 'bg-fault/15 text-fault',
  warning: 'bg-lamp/15 text-lamp',
  info: 'bg-charge/15 text-charge',
}

export function AlertIcon({ alert }: { alert: AlertResponse }) {
  const Icon = icons[alert.kind]
  return (
    <span
      className={`grid size-9 shrink-0 place-items-center rounded-lg ${paint[alert.severity]}`}
      aria-hidden="true"
    >
      <Icon className="size-[18px]" />
    </span>
  )
}
