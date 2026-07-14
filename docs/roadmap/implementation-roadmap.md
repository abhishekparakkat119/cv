# Implementation Roadmap

## Operating Rule

**After completing each phase/module, pause and wait for explicit approval before continuing.**

Approval replies:
- `APPROVE DESIGN` → start Phase 0
- `APPROVE PHASE N` → continue to next
- `REVISE: ...` → adjust, then re-approve

---

## Status

| Phase | Name | Status |
|-------|------|--------|
| 0 | Foundation (Monorepo Scaffold) | ✅ Complete |
| 1 | Identity, Tenancy, Security | ✅ Complete |
| 2 | CRM Core | ✅ Complete |
| 3 | Executive Dashboard + Analytics | ✅ Complete |
| 4 | Offline Retail (Jewels) | ✅ Complete |
| 5 | Ecommerce (Shopify) | ✅ Complete |
| 6 | Inventory + Finance | ✅ Complete |
| 7 | Notifications + Automation | ✅ Complete — awaiting approval |
| 8+ | Marketing / … | ⏳ Blocked on Phase 7 approval |

---

## Phase 0 — Foundation (Monorepo Scaffold)

**Deliverables**
- pnpm + Turborepo monorepo
- `apps/api`, `apps/web`, `packages/database`, shared configs
- Docker Compose (Postgres, Redis, Meilisearch, MinIO)
- Prisma schema v1 (core identity/tenant/CRM stubs)
- Auth skeleton + tenant middleware
- CI: lint, typecheck, unit test, build
- Developer README + `.env.example`

**Exit criteria:** `pnpm dev` boots API + web; health checks green; migrations apply.

---

## Phase 1 — Identity, Tenancy, Security

**Modules:** Identity & Access, Tenant & Org, Audit

**Deliverables**
- Users, roles, permissions, role bindings
- MFA (TOTP) for privileged roles
- RLS policies
- Audit log pipeline
- Tenant switcher in UI
- Seed: Parakkat Jewels + Nature Resorts tenants

**Exit criteria:** Multi-tenant login works; unauthorized cross-tenant access blocked; audit entries on mutations.

**Implemented in:** `cursor/parakkat-os-phase-1-c18a`

---

## Phase 2 — CRM Core

**Modules:** CRM

**Deliverables**
- Customer profiles (fields per PRD)
- Lead pipeline, tasks, reminders, appointments
- Communications timeline
- Meilisearch customer search (Postgres fallback)
- Store visit tracking hooks

**Exit criteria:** CRUD + pipeline board live; search works; unit + integration smoke tests.

**Implemented in:** `cursor/parakkat-os-phase-2-c18a`

---

## Phase 3 — Executive Dashboard + Analytics Base

**Modules:** Analytics (read), KPI rollups

**Deliverables**
- Executive dashboard (revenue, profit, offline/online, ROAS, MER, CAC, LTV, store/salesperson, footfall, conversion, inventory, retention, AI recs)
- ECharts visualizations
- Date/store filters, compare mode
- `KpiSnapshot` materialization + export PDF/Excel v1 payloads

**Exit criteria:** Dashboard renders seeded demo data; export downloadable.

**Implemented in:** `cursor/parakkat-os-phase-3-c18a`

---

## Phase 4 — Offline Retail (Jewels)

**Modules:** Offline Retail

**Deliverables**
- Walk-ins, invoices, footfall, targets
- Conversion %, avg billing, store ranking
- Salesperson performance views
- Link invoices → CRM customer + inventory movements

**Exit criteria:** Store manager can capture daily operations end-to-end.

**Implemented in:** `cursor/parakkat-os-phase-4-c18a`

---

## Phase 5 — Ecommerce (Shopify)

**Modules:** Ecommerce + Inventory sync

**Deliverables**
- OAuth/token connect
- Webhooks + backfill
- Products, collections, orders, customers, inventory, coupons, abandoned carts
- Wishlist + basic product analytics

**Exit criteria:** Staging Shopify store syncs; order creates/updates CRM + KPIs.

**Implemented in:** `cursor/parakkat-os-phase-5-c18a`

---

## Phase 6 — Inventory + Finance Foundations

**Modules:** Inventory, Finance

**Deliverables**
- Warehouses, stock movements, ageing, POs, vendors
- Reorder suggestions
- Revenue/expense ledger posts from sales
- Cashflow + basic tax report stubs

**Exit criteria:** Stock deducts on invoice/order; finance summary matches sample sales.

**Implemented in:** `cursor/parakkat-os-phase-6-c18a`

---

## Phase 7 — Notifications + Automation Engine

**Modules:** Notifications, Automation

**Deliverables**
- Email, WhatsApp, SMS, Push, Slack providers (adapters)
- Workflow builder UI (Make-like)
- Temporal (or BullMQ saga) runner
- Dozen+ built-in recipes (post-purchase journey etc.)

**Exit criteria:** Publish workflow; purchase trigger runs full journey in staging.

**Implemented in:** `cursor/parakkat-os-phase-7-c18a`

---

## Phase 8 — Marketing Integrations

**Modules:** Marketing

**Deliverables**
- Meta Ads + CAPI
- Google Ads + OCI + GA4 + Merchant Center connectors
- Attribution engine v1
- Budget / ROAS tracking dashboards
- Looker Studio export guidance / BigQuery optional later

**Exit criteria:** Spend + conversions visible; offline invoice can emit OCI/CAPI events.

**Implemented in:** `cursor/parakkat-os-phase-8-c18a`

---

## Phase 9 — AI Assistant

**Modules:** AI Core (assistant)

**Deliverables**
- AI Gateway + tool registry
- Natural language KPI Q&A
- Recommendations feed
- Conversation history
- Cost caps + observability

**Exit criteria:** Questions like “yesterday’s revenue” answered from real tools, not hallucinated.

---

## Phase 10 — Chatbot Omnichannel

**Modules:** Chatbot

**Deliverables**
- Website widget
- WhatsApp / Instagram / Messenger adapters
- Lead capture, FAQs, order tracking, appointments, handoff

**Exit criteria:** Web + one messaging channel live in staging.

---

## Phase 11 — AI Voice Agent

**Modules:** Voice

**Deliverables**
- Twilio inbound/outbound
- Sarvam STT/TTS multilingual
- Appointment booking, order tracking, lead qualification
- Human transfer, recording, CRM updates

**Exit criteria:** Test call completes booking + writes CRM communication.

---

## Phase 12 — HR + Hospitality Vertical

**Modules:** HR, Hospitality

**Deliverables**
- Employee, attendance, leave, tasks, KPI, hiring, training
- Resort properties, reservations, occupancy, direct booking flows
- Vertical profile switching in UI

**Exit criteria:** Resorts tenant uses hospitality nav; Jewels remains retail-focused.

---

## Phase 13 — Advanced AI + Reports

**Modules:** Predictive AI, Reports

**Deliverables**
- Churn, demand, revenue forecast, anomalies, marketing waste
- Product recommendations
- Meeting summaries, SOP/report/copy generation, image analysis
- Scheduled daily/weekly/monthly/quarterly/yearly reports + AI summaries

**Exit criteria:** Nightly jobs populate predictions; scheduled email report delivered.

---

## Phase 14 — Hardening & Production

**Deliverables**
- Load testing, security review, backup drills
- Terraform/AWS deploy docs
- Prometheus/Grafana dashboards
- Sentry fully wired
- Runbooks + developer docs complete
- Penetration-test checklist

**Exit criteria:** Production deployment checklist signed off.

---

## Built-in Automation Recipes (Phase 7 target list)

1. Post-purchase journey (CRM → invoice → WhatsApp → review → referral → cross-sell → loyalty)
2. Abandoned cart recovery
3. Lead follow-up cadence
4. Appointment reminder (T-24h, T-2h)
5. Birthday / anniversary offer
6. Win-back for churn risk
7. Stock reorder alert → PO draft
8. High-value walk-in VIP notify
9. No-show appointment recovery
10. New Shopify order → offline attribution ping
11. Negative review escalation
12. Daily store target miss alert
13. Resort pre-arrival guest message
14. Resort post-stay review + direct rebooking
15. Salesperson daily digest

---

## Testing Strategy (every phase)

| Layer | Tooling |
|-------|---------|
| Unit | Vitest / Jest |
| Integration | Nest testing + Testcontainers (Postgres/Redis) |
| E2E | Playwright (critical flows) |
| Contract | OpenAPI diff in CI |
| Load | k6 on critical APIs (Phase 14) |

---

## Immediate Next Step After Design Approval

Execute **Phase 0** only, then pause for `APPROVE PHASE 0`.
