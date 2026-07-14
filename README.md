# Parakkat OS

AI-Powered Business Operating System for the Parakkat Group.

**Current implementation status:** Phase 3 — Executive Dashboard + Analytics (Phases 0–2 included).

Architecture docs: [`docs/README.md`](./docs/README.md)

## Stack

- Monorepo: pnpm + Turborepo
- API: NestJS (`apps/api`)
- Web: Next.js (`apps/web`)
- DB: PostgreSQL + Prisma (`packages/database`)
- Cache/queues (infra ready): Redis
- Search: Meilisearch (optional; Postgres fallback)

## Quick start

```bash
# 1. Install
pnpm install

# 2. Env
cp .env.example .env

# 3. Infra
docker compose -f infrastructure/docker/docker-compose.yml up -d

# 4. Database
pnpm db:generate
pnpm db:migrate
pnpm db:seed
# optional RLS policies:
psql "$DATABASE_URL" -f packages/database/prisma/rls.sql

# 5. Run
pnpm dev
```

- Web: http://localhost:3000
- API: http://localhost:3001/api/v1
- Swagger: http://localhost:3001/api/docs

### Seeded logins

| Email | Password | Role |
|-------|----------|------|
| `admin@parakkat.os` | `ChangeMe!123` | super_admin (Jewels + Resorts) |
| `jewels.admin@parakkat.os` | `ChangeMe!123` | tenant_admin (Jewels) |

## Phase 5 capabilities

- Shopify Admin token connect (encrypted at rest) + connection status
- Demo/live sync trigger: products, variants, collections, coupons, abandoned carts, orders
- Public webhook ingress with HMAC verification (`POST /ecommerce/shopify/webhooks`)
- Order upsert → CRM customer match/create + LTV increment + `revenue_online` KPI
- Wishlist linked to synced products (seed)
- Basic ecommerce analytics (revenue, AOV, top products)
- UI: `/ecommerce/connect`, products, orders, carts, coupons, analytics

## Approval gate

Reply `APPROVE PHASE 5` to continue to Phase 6 (Inventory + Finance), or `REVISE: …` for changes.
