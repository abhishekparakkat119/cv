# 01 — System Architecture

## 1. Vision

Parakkat OS is a **multi-tenant, modular, event-driven Business Operating System** that unifies CRM, ecommerce, offline retail, hospitality, marketing, finance, HR, inventory, automation, and AI into one platform.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                   │
│  Next.js Web App (Admin / Store / Resort)  │  Mobile PWA  │  Public Widgets │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │ HTTPS / WSS
┌──────────────────────────────────▼──────────────────────────────────────────┐
│                           EDGE / GATEWAY                                    │
│         Cloudflare → Nginx → API Gateway (NestJS) + Auth.js/Clerk           │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │
        ┌──────────────────────────┼──────────────────────────┐
        ▼                          ▼                          ▼
┌───────────────┐        ┌─────────────────┐        ┌─────────────────┐
│  Core APIs    │        │  AI Services    │        │  Realtime       │
│  (NestJS)     │        │  Assistant /    │        │  WebSocket /    │
│  Domain Mods  │        │  Voice / Chat   │        │  Notifications  │
└───────┬───────┘        └────────┬────────┘        └────────┬────────┘
        │                         │                          │
        └─────────────────────────┼──────────────────────────┘
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         PLATFORM SERVICES                                   │
│  BullMQ Queues │ Temporal Workflows │ Meilisearch │ Redis Cache │ S3        │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │
┌──────────────────────────────────▼──────────────────────────────────────────┐
│                         DATA LAYER                                          │
│  PostgreSQL (primary)  │  Read replicas  │  Analytics views / Materialized  │
└─────────────────────────────────────────────────────────────────────────────┘
                                   │
┌──────────────────────────────────▼──────────────────────────────────────────┐
│                    EXTERNAL INTEGRATIONS                                    │
│  Shopify │ Meta │ Google Ads/GA4/GMC │ Twilio │ Sarvam │ WhatsApp │ Slack   │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 2. Architectural Styles

| Style | Where Applied |
|-------|---------------|
| **Modular Monolith first** | NestJS modules per bounded context; extract services later if needed |
| **Clean Architecture** | Domain → Application → Infrastructure → Interfaces |
| **Domain-Driven Design** | Bounded contexts, aggregates, domain events |
| **Event-driven** | Domain events → BullMQ / Temporal for async workflows |
| **CQRS-lite** | Write models via Prisma; read models via SQL views / Redis / Meilisearch |
| **Multi-tenant** | Shared DB, `tenant_id` on all business tables, RLS policies |

## 3. Bounded Contexts (Modules)

| Context | Responsibility | Primary Actors |
|---------|----------------|----------------|
| **Identity & Access** | Users, roles, MFA, sessions, API keys | Admins, all staff |
| **Tenant & Org** | Businesses, stores, resorts, brands | Super-admin |
| **CRM** | Customers, leads, pipeline, communications | Sales, CX |
| **Ecommerce** | Shopify sync, products, orders, carts | Ecommerce team |
| **Offline Retail** | Walk-ins, invoices, footfall, targets | Store managers |
| **Hospitality** | Rooms, bookings, occupancy, guests | Resort ops |
| **Inventory** | Stock, warehouses, POs, ageing, forecast | Inventory |
| **Finance** | Revenue, expenses, invoices, tax, cashflow | Finance |
| **Marketing** | Ads, attribution, ROAS, CAPI, OCI | Marketing |
| **Automation** | Workflow builder, triggers, actions | Ops / Marketing |
| **Notifications** | Email, WhatsApp, SMS, Push, Slack | System |
| **HR** | Employees, attendance, leave, KPIs, hiring | HR |
| **Analytics** | Dashboards, comparisons, exports | Leadership |
| **Reports** | Scheduled reports, AI summaries | Leadership |
| **AI Core** | Assistant, recommendations, forecasting | All |
| **Voice Agent** | Twilio + Sarvam call flows | CX / Sales |
| **Chatbot** | Web / WA / IG / Messenger | CX / Sales |
| **Audit & Security** | Audit logs, activity, backups | Security |

## 4. Multi-Tenancy Model

### Strategy: Shared Database + Tenant Isolation

- Every business row includes `tenant_id` (UUID).
- PostgreSQL Row-Level Security (RLS) enforced at DB layer.
- Application middleware injects `tenant_id` from JWT claims.
- Super-admin (Parakkat Group HQ) can query cross-tenant via elevated role.
- Shared reference data (countries, currencies) is tenant-agnostic.

### Tenant Hierarchy

```
Organization (Parakkat Group)
 └── Tenant (Parakkat Jewels | Nature Resorts | Future)
      ├── Brand / Vertical (optional)
      ├── Location (Store | Resort Property)
      │    └── Counter / Outlet / Room Category
      └── Users (scoped by role + location)
```

### Vertical Profiles

Tenants declare a **vertical profile** that enables/disables modules:

| Profile | Enabled Modules |
|---------|-----------------|
| `retail_jewelry` | CRM, Ecommerce, Offline Retail, Inventory, Marketing, Finance, AI |
| `hospitality` | CRM, Hospitality, Inventory, Marketing, Finance, AI |
| `generic` | CRM, Finance, HR, Automation, Analytics, AI |

## 5. Request Flow (Sync)

```
Client → Cloudflare → Nginx → NestJS Gateway
  → Auth Guard (JWT / session)
  → Tenant Guard (resolve tenant + RLS context)
  → Permission Guard (RBAC)
  → Controller → Application Use Case → Domain Service → Prisma Repository
  → Domain Event Bus → Outbox → BullMQ / Temporal
```

## 6. Async Architecture

### BullMQ Queues

| Queue | Purpose |
|-------|---------|
| `integrations.shopify` | Product/order/customer sync |
| `integrations.meta` | Ads, CAPI |
| `integrations.google` | Ads, GA4, OCI, GMC |
| `notifications.*` | Channel-specific delivery |
| `ai.inference` | Assistant, forecast, churn jobs |
| `analytics.rollup` | Daily/hourly KPI materialization |
| `search.index` | Meilisearch indexing |
| `audit.persist` | Async audit writes |

### Temporal Workflows

Used for **long-running, durable** multi-step automations:

- Post-purchase journey (invoice → WhatsApp → review → referral → loyalty)
- Abandoned cart recovery sequences
- Lead nurture sequences
- Report generation + email delivery
- Voice call follow-up campaigns

BullMQ handles short jobs; Temporal handles multi-day sagas with timers, retries, and human-in-the-loop.

## 7. Data Architecture

| Store | Use |
|-------|-----|
| **PostgreSQL** | System of record |
| **Redis** | Sessions, rate limits, hot KPIs, idempotency keys |
| **Meilisearch** | Customer/product/order/global search |
| **S3** | Invoices, recordings, exports, images, SOP docs |
| **Materialized Views** | Executive dashboard KPIs |

### Event Outbox Pattern

Domain events written in the same DB transaction as state changes → outbox poller → message bus. Guarantees at-least-once delivery without dual-write issues.

## 8. Frontend Architecture

- **Next.js App Router** + TypeScript + Tailwind
- Apps:
  - `apps/web` — primary OS dashboard
  - `apps/storefront-widget` — embeddable chatbot / booking widget
  - `apps/docs` — developer docs (optional)
- Shared UI: `packages/ui` (design system)
- State: React Query / TanStack Query for server state; Zustand for local UI
- Charts: Apache ECharts
- Maps: Google Maps (store / resort locations)

### UI Information Architecture (Web)

```
Sidebar (tenant-aware)
 ├── Dashboard (Executive)
 ├── CRM
 ├── Ecommerce
 ├── Offline Retail / Hospitality (by vertical)
 ├── Inventory
 ├── Marketing
 ├── Automation
 ├── Finance
 ├── HR
 ├── Analytics & Reports
 ├── AI Assistant
 ├── Settings (Users, Roles, Integrations, Audit)
```

## 9. Infrastructure Topology (AWS)

```
Cloudflare (CDN, WAF, DNS)
    │
ALB / Nginx
    │
ECS Fargate / EKS
 ├── web (Next.js)
 ├── api (NestJS)
 ├── worker-bullmq
 ├── worker-temporal
 └── ai-gateway
RDS PostgreSQL (Multi-AZ)
ElastiCache Redis
OpenSearch/Meilisearch (ECS or managed)
S3 + CloudFront
Secrets Manager / SSM
Sentry + Prometheus + Grafana
GitHub Actions → ECR → deploy
```

## 10. Non-Functional Requirements

| NFR | Target |
|-----|--------|
| API p95 latency | < 300ms (CRUD), < 2s (analytics aggregates) |
| Availability | 99.9% |
| RPO / RTO | 15 min / 1 hour |
| Tenant isolation | Hard fail on missing tenant context |
| Auditability | All mutations logged |
| Encryption | TLS in transit; AES-256 at rest (RDS/S3) |
| PII | Field-level encryption for sensitive fields; masking in logs |

## 11. Scalability Path

1. **Now:** Modular monolith, vertical scaling + read replicas
2. **Later:** Extract high-load contexts (Ecommerce sync, Voice, Notifications) into services
3. **Analytics:** Move heavy rollups to dedicated read DB / warehouse if volume requires

## 12. Observability

- **Sentry** — errors (FE + BE)
- **OpenTelemetry** — traces across API → workers
- **Prometheus + Grafana** — metrics (queue depth, latency, error rate, AI cost)
- **Structured JSON logs** — correlation IDs (`request_id`, `tenant_id`, `user_id`)
