# Fleet Mission Control frontend

React 19 and Vite frontend for the Fleet Mission Control operations workspace.

## Setup

Use Node.js 20.19+ or 22.12+.

```bash
npm install
cp .env.example .env
npm run dev
```

The development server proxies `/api`, `/ingest`, `/actuator`, and `/ws` to the backend. Set `BACKEND_PROXY_TARGET` and `MANAGEMENT_PROXY_TARGET` in the environment when the backend ports differ from the defaults.

## Environment

- `VITE_API_BASE_URL`: REST and SSE base URL. Keep `/api` for the development proxy.
- `VITE_WS_URL`: optional WebSocket URL. Leave empty to derive `/ws/map` from the page origin.
- `VITE_MAP_STYLE_URL`: MapLibre vector style URL. The map does not load without it.

Do not place API keys, passwords, or other secrets in `VITE_` variables.

## Commands

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run preview
```

## Runtime behavior

- One authenticated SSE stream and one map WebSocket are owned by the signed-in app session.
- REST responses and realtime messages are validated at the network boundary.
- TanStack Query owns server data; Zustand owns live map and connection state.
- The `/alerts` page supports filtering and operator acknowledge/resolve actions.
- Operators can confirm district outage scenarios from `/map`.
- Pages change with the browser's View Transitions. Every in-app link needs the `viewTransition` prop, and routes must be registered directly in `src/app/router.tsx`.
- Vehicle icons come from `src/features/fleet/lib/vehicleGlyphs.ts`, shared by the lists and the map.
- Status tiles use `GET /api/fleet/summary`, so counts cover the entire tenant fleet.
- Design rules (colors, type, spacing, shared components) are in [CLAUDE.md](../CLAUDE.md).
