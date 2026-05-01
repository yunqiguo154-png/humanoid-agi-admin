# Humanoid AGI Admin

Vue 3 + Vite + TypeScript admin console for the Humanoid AGI API contract.

This project includes:

- Frontend admin console
- Local mock backend
- `openapi.json` API contract
- Contract check script

## Requirements

- Node.js 18+
- npm

## Quick Start On Windows

Double click:

```text
start-dev.bat
```

Or run:

```powershell
npm.cmd install
npm.cmd run dev:all
```

This starts:

- Mock backend: `http://127.0.0.1:8000`
- Frontend: check the Vite terminal output, usually `http://127.0.0.1:5173/`

If port 5173 is busy, Vite will use 5174 or another nearby port.

## Manual Start

Terminal 1:

```powershell
npm.cmd run mock:backend
```

Terminal 2:

```powershell
npm.cmd run dev
```

## Check The Backend

Open:

```text
http://127.0.0.1:8000/health
```

OpenAPI contract:

```text
http://127.0.0.1:8000/openapi.json
```

## Check API Contract

```powershell
npm.cmd run contract:check
```

This verifies that frontend API paths and HTTP methods exist in `openapi.json`.

## Build

```powershell
npm.cmd run build
```

## Full Check

```powershell
npm.cmd run check
```

This runs:

- `contract:check`
- `build`

## Project Structure

```text
openapi.json                 API contract
mock-backend/server.cjs      Local mock backend
src/api/types.ts             Shared frontend field types
src/api/humanoid.ts          API client wrapper
src/views/                   Main pages
scripts/check-openapi-contract.cjs
scripts/dev-all.cjs
```

## Use A Real Backend Later

If a real backend is available, run it at:

```text
http://127.0.0.1:8000
```

If the real backend uses another port, create `.env` from `.env.example`:

```env
VITE_API_BASE_URL=/api
VITE_BACKEND_URL=http://127.0.0.1:YOUR_PORT
```
