# Parakkat OS

AI-Powered Business Operating System for the Parakkat Group.

**Current implementation status:** Phase 2 — CRM Core (Phases 0–1 included).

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

## Phase 2 capabilities

- Customer profiles (LTV, loyalty, consents, wishlist, store visits)
- Lead pipeline board with stage moves
- Tasks + reminders
- Appointments
- Communications timeline / notes
- Customer search (Meilisearch when available, else Postgres)
- CRM nav in OS shell

## Approval gate

Reply `APPROVE PHASE 2` to continue to Phase 3 (Executive Dashboard), or `REVISE: …` for changes.
