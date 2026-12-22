import type { VehicleKind, VehicleStatus } from '@/shared/types/contracts'

/** One 24x24 stroke drawing per vehicle type, shared by the lists and the map. */
export const kindGlyphs: Record<VehicleKind, string> = {
  drone:
    'M2.5 5.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15.5 5.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2.5 18.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15.5 18.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M7.7 7.7l8.6 8.6M16.3 7.7l-8.6 8.6M10 10h4v4h-4z',
  scooter:
    'M3 18.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M16 18.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M8 18.5h4.5c0-3.2 1.9-5.3 5-5.9M18.1 16L15.4 4.5H11.5',
  ev_charger:
    'M4.5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M2.5 21h14M14.5 11.5h1.2a2 2 0 0 1 2 2v3a1.9 1.9 0 0 0 3.8 0V9.5L18.3 6M10.3 7l-2.6 4.6h3.6L8.7 16.2',
}

export const statusHex: Record<VehicleStatus, string> = {
  active: '#7fdba6',
  idle: '#b9c2c3',
  charging: '#82bdf0',
  offline: '#f0b45f',
  fault: '#f5826f',
}
