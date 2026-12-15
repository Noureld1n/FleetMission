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
- `VITE_MAP_STYLE_URL`: MapLibre vector style URL.
- `VITE_DEMO_VIEWER_EMAIL` and `VITE_DEMO_OPERATOR_EMAIL`: optional public demo account hints.

Do not place API keys, passwords, or other secrets in `VITE_` variables.

## Commands

```bash
npm run typecheck
npm run lint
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
- Status tiles use `GET /api/fleet/summary`, so counts cover the entire tenant fleet.
