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

## Phase 3 capabilities

- Executive dashboard KPIs (revenue, profit, offline/online, ROAS, MER, CAC, LTV, footfall, conversion, inventory, retention)
- ECharts revenue trend + ranking charts
- Date / store filters and store·product·campaign compare
- AI recommendation cards
- Export Excel (CSV v1) / PDF (JSON v1)
- Daily KPI rollup worker heartbeat

## Approval gate

Reply `APPROVE PHASE 3` to continue to Phase 4 (Offline Retail), or `REVISE: …` for changes.
