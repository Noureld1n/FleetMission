import type { VehicleStatus } from '@/shared/types/contracts'

const paint: Record<VehicleStatus, string> = {
  active: 'bg-live',
  idle: 'bg-[#b9c2c3]',
  charging: 'bg-charge',
  offline: 'border-2 border-lamp bg-background',
  fault: 'bg-fault outline-1 outline-offset-1 outline-fault',
}

/** Offline is hollow and fault is ringed, so trouble never depends on color alone. */
export function StatusDot({
  status,
  className = 'size-2.5',
}: {
  status: VehicleStatus
  className?: string
}) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full ${paint[status]} ${className}`}
      aria-hidden="true"
    />
  )
}
