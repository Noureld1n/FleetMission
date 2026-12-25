import { kindGlyphs } from '@/features/fleet/lib/vehicleGlyphs'
import type { VehicleKind, VehicleStatus } from '@/shared/types/contracts'

const paint: Record<VehicleStatus, string> = {
  active: 'bg-live/15 text-live',
  idle: 'bg-idle/15 text-idle',
  charging: 'bg-charge/15 text-charge',
  offline: 'border border-dashed border-lamp text-lamp',
  fault: 'bg-fault/15 text-fault outline-1 outline-offset-2 outline-fault',
}

/** The vehicle's type as an icon, its status as the color. Offline is hollow and fault is ringed. */
export function VehicleBadge({
  kind,
  status,
  className = 'size-9',
  transitionName,
}: {
  kind: VehicleKind
  status: VehicleStatus
  className?: string
  /** Carries the icon from one page to the next. */
  transitionName?: string
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full ${paint[status]} ${className}`}
      style={{ viewTransitionName: transitionName }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-[58%]"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={kindGlyphs[kind]} />
      </svg>
    </span>
  )
}
