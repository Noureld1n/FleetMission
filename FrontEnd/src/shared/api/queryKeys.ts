export const queryKeys = {
  alerts: (filters: object = {}) => ['alerts', filters] as const,
  dashboards: () => ['dashboards'] as const,
  dashboard: (id: string) => ['dashboard', id] as const,
  vehicles: (filters: object) => ['vehicles', filters] as const,
  vehicle: (id: string) => ['vehicle', id] as const,
  vehicleKinds: () => ['vehicle-kinds'] as const,
  vehicleHistory: (id: string, days: number) => ['vehicle-history', id, days] as const,
  districts: (filters: object = {}) => ['districts', filters] as const,
  fleetMetrics: () => ['metrics', 'fleet'] as const,
  fleetSummary: () => ['fleet-summary'] as const,
}
