import { RESERVE_PCT } from '@/features/dashboards/lib/chargeBoard'

export function BatteryLevel({ value }: { value?: number | null }) {
  if (value == null) return <span className="text-muted-foreground">No reading</span>
  const low = value <= RESERVE_PCT
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className="h-1.5 w-10 overflow-hidden sm:w-14 rounded-full bg-white/10"
        aria-hidden="true"
      >
        <span
          className={`block h-full rounded-full ${low ? 'bg-lamp' : 'bg-foreground/70'}`}
          style={{ width: `${value}%` }}
        />
      </span>
      <span className={`min-w-10 text-right font-medium tabular-nums ${low ? 'text-lamp' : ''}`}>
        {value}%
      </span>
    </span>
  )
}
