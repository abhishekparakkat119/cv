# 03 — Monorepo Folder Structure

## Tooling

| Tool | Choice |
|------|--------|
| Monorepo | pnpm workspaces + Turborepo |
| Language | TypeScript everywhere |
| Backend | NestJS |
| Frontend | Next.js (App Router) |
| ORM | Prisma |
| Packages | Shared types, UI, configs, SDK |

## Root Layout

```
parakkat-os/
├── apps/
│   ├── web/                      # Next.js OS dashboard
│   ├── api/                      # NestJS API (modular monolith)
│   ├── worker/                   # BullMQ workers
│   ├── temporal-worker/          # Temporal workflows & activities
│   ├── ai-gateway/               # Model routing, RAG, tool-calling
│   └── docs-site/                # Optional developer docs
│
├── packages/
│   ├── database/                 # Prisma schema, migrations, client
│   ├── domain/                   # Shared domain types & events (pure)
│   ├── contracts/                # OpenAPI-generated TS types / Zod schemas
│   ├── ui/                       # Design system (Tailwind + Radix)
│   ├── config-eslint/
│   ├── config-typescript/
│   ├── config-tailwind/
│   ├── sdk/                      # Internal typed API client
│   └── utils/                    # Shared helpers (money, phone, dates)
│
├── infrastructure/
│   ├── docker/
│   │   ├── Dockerfile.api
│   │   ├── Dockerfile.web
│   │   ├── Dockerfile.worker
│   │   └── docker-compose.yml    # Local: Postgres, Redis, Meilisearch, MinIO
│   ├── nginx/
│   ├── terraform/                # AWS infra (later phases)
│   └── k8s/                      # Optional manifests
│
├── .github/workflows/
│   ├── ci.yml
│   ├── cd-staging.yml
│   └── cd-production.yml
│
├── docs/                         # Architecture & product docs (this package)
├── scripts/                      # Seed, migrate, codegen
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
├── .env.example
└── README.md
```

## NestJS API Internal Structure (Clean Architecture)

```
apps/api/src/
├── main.ts
├── app.module.ts
├── bootstrap/
│   ├── swagger.ts
│   ├── validation.ts
│   └── telemetry.ts
│
├── modules/
│   ├── identity/
│   ├── tenant/
│   ├── crm/
│   ├── ecommerce/
│   ├── retail/
│   ├── hospitality/
│   ├── inventory/
│   ├── finance/
│   ├── marketing/
│   ├── automation/
│   ├── notifications/
│   ├── hr/
│   ├── analytics/
│   ├── reports/
│   ├── ai/
│   ├── voice/
│   ├── chatbot/
│   └── audit/
│
├── shared/
│   ├── guards/                   # Auth, Tenant, Permission
│   ├── interceptors/
│   ├── filters/
│   ├── decorators/
│   ├── middleware/
│   └── outbox/
│
└── health/
```

### Per-Module Layout (example: `crm`)

```
modules/crm/
├── crm.module.ts
├── domain/
│   ├── entities/
│   ├── value-objects/
│   ├── events/
│   ├── repositories/             # Interfaces only
│   └── services/
├── application/
│   ├── commands/                 # CreateCustomer, UpdateLeadStage...
│   ├── queries/                  # GetCustomer, SearchCustomers...
│   ├── dto/
│   └── mappers/
├── infrastructure/
│   ├── persistence/              # Prisma repositories
│   ├── search/                   # Meilisearch adapters
│   └── messaging/                # Event publishers
└── interfaces/
    ├── http/                     # Controllers
    └── rpc/                      # Internal message handlers (optional)
```

**Dependency rule:** `interfaces` → `application` → `domain` ← `infrastructure`  
Infrastructure implements domain repository ports. Domain has zero Nest/Prisma imports.

## Frontend Structure (`apps/web`)

```
apps/web/
├── app/
│   ├── (auth)/
│   ├── (os)/
│   │   ├── layout.tsx            # Shell: sidebar, tenant switcher, AI drawer
│   │   ├── dashboard/
│   │   ├── crm/
│   │   ├── ecommerce/
│   │   ├── retail/
│   │   ├── hospitality/
│   │   ├── inventory/
│   │   ├── marketing/
│   │   ├── automation/
│   │   ├── finance/
│   │   ├── hr/
│   │   ├── analytics/
│   │   ├── reports/
│   │   ├── ai/
│   │   └── settings/
│   └── api/                      # BFF routes if needed
├── components/
├── features/                     # Feature-sliced UI modules
├── lib/
│   ├── api-client.ts
│   ├── auth.ts
│   └── charts.ts
└── styles/
```

## Package Boundaries

| Package | May Import |
|---------|------------|
| `domain` | nothing (pure TS) |
| `database` | Prisma only |
| `contracts` | Zod / OpenAPI types |
| `utils` | nothing external heavy |
| `ui` | React, Tailwind |
| `sdk` | `contracts` |
| `apps/*` | packages as needed |

## Codegen Pipeline

1. Prisma schema → migrate → client (`packages/database`)
2. OpenAPI → TS types + Zod (`packages/contracts`)
3. Nest Swagger decorators keep OpenAPI in sync
4. Turborepo caches `build`, `test`, `lint`, `typecheck`

## Local Development Stack

`docker-compose.yml` services:

- `postgres:16`
- `redis:7`
- `meilisearch`
- `minio` (S3-compatible)
- `mailpit` (email catcher)
- `temporal` + `temporal-ui` (Phase 2+)

Apps run via `pnpm dev` (Turbo).
