# Customer Feedback Intelligence

A full-stack web application for Product Managers to analyze customer feedback using AI. Users create product profiles, upload feedback CSVs, and view sentiment and category insights on a dashboard.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/feedback-app run dev` — run the frontend (port 25771)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-provisioned)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS, Wouter routing, Recharts, TanStack Query
- API: Express 5 (artifacts/api-server)
- DB: PostgreSQL + Drizzle ORM (Replit built-in)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod validation schemas
- `lib/db/src/schema/` — Drizzle DB schema (products, uploads, feedback items)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/feedback-app/src/` — React frontend
  - `pages/products/` — Products list, new product form, dashboard, upload, feedback pages
  - `components/Layout.tsx` — Sidebar + nav layout shell

## Architecture decisions

- Contract-first: OpenAPI spec drives both server-side Zod validation and client-side React Query hooks via Orval codegen
- Date serialization: DB returns `Date` objects; route handlers call `.toISOString()` before Zod parsing to satisfy string-typed spec fields
- Sidebar reflects product list live via `useListProducts` — no separate state management needed
- Recharts used for all charts (pie/donut for sentiment, bar for categories, line for trends)
- AI processing intentionally not implemented in MVP — all feedback items have manually seeded sentiment/category values

## Product

- **Products screen** (`/products`): Browse and create product profiles
- **Product Setup** (`/products/new`): Form with name, description, industry, target audience
- **Upload screen** (`/products/:id/upload`): Drag-and-drop CSV upload with file validation and upload history
- **Dashboard** (`/products/:id/dashboard`): Stats cards, sentiment pie chart, category bar chart, trend line chart, recent uploads
- **Feedback screen** (`/products/:id/feedback`): Paginated table of all feedback items with sentiment badge and category

## User preferences

- Do NOT implement AI processing in MVP
- Do NOT implement authentication in MVP
- Focus on app foundation and UI structure

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after any OpenAPI spec change
- Body schema names in OpenAPI must be entity-shaped (e.g. `ProductInput`), never operation-shaped (e.g. `CreateProductBody`) — Orval collision
- Never use `console.log` in server code — use `req.log` in handlers, `logger` singleton elsewhere
- Date objects from Drizzle must be `.toISOString()`-d before Zod parsing in route handlers

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
