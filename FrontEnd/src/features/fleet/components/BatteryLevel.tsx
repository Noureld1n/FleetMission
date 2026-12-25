import { RESERVE_PCT } from '@/features/dashboards/lib/chargeBoard'

export function BatteryLevel({
  value,
  wide = false,
}: {
  value?: number | null
  /** Fills its column from tablets up, so levels compare down a list. */
  wide?: boolean
}) {
  if (value == null) return <span className="text-muted-foreground">No reading</span>
  const low = value <= RESERVE_PCT
  return (
    <span className={`inline-flex items-center gap-3 ${wide ? 'md:flex' : ''}`}>
      <span
        className={`h-1 w-10 overflow-hidden rounded-full bg-white/10 sm:w-14 ${wide ? 'md:w-auto md:grow' : ''}`}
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
