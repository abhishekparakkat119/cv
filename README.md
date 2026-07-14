# Parakkat OS

AI-Powered Business Operating System for the Parakkat Group.

**Current implementation status:** Phase 1 — Identity, Tenancy, Security (plus Phase 0 foundation).

Architecture docs: [`docs/README.md`](./docs/README.md)

## Stack

- Monorepo: pnpm + Turborepo
- API: NestJS (`apps/api`)
- Web: Next.js (`apps/web`)
- DB: PostgreSQL + Prisma (`packages/database`)
- Cache/queues (infra ready): Redis
- Search (infra ready): Meilisearch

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
pnpm --filter @parakkat/database exec tsx prisma/apply-rls.ts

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

## Phase 1 capabilities

- Multi-tenant login / refresh / logout
- Tenant switcher
- RBAC (roles + permissions)
- TOTP MFA setup / verify
- Locations per tenant
- Audit log
- PostgreSQL RLS SQL (`packages/database/prisma/rls.sql`)

## Approval gate

Reply `APPROVE PHASE 1` to continue to Phase 2 (CRM Core), or `REVISE: …` for changes.
