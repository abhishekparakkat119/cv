# Parakkat OS — Design Package

**Status:** Architecture Phase (awaiting approval before implementation)  
**Version:** 0.1.0-design  
**Date:** 2026-07-13

This package defines the complete system design for **Parakkat OS**, the AI-powered Business Operating System for the Parakkat Group (Jewels + Nature Resorts + future businesses).

---

## Documents

| Document | Purpose |
|----------|---------|
| [01 — System Architecture](./architecture/01-system-architecture.md) | High-level architecture, bounded contexts, multi-tenancy, infra |
| [02 — Domain Model](./architecture/02-domain-model.md) | DDD domains, aggregates, events, ubiquitous language |
| [03 — Folder Structure](./architecture/03-folder-structure.md) | Monorepo layout, package boundaries, Clean Architecture layers |
| [04 — Security & Tenancy](./architecture/04-security-tenancy.md) | RBAC, MFA, audit, encryption, tenant isolation |
| [05 — AI Architecture](./architecture/05-ai-architecture.md) | Assistant, voice, chatbot, ML pipelines, model routing |
| [06 — Integration Map](./architecture/06-integrations.md) | Shopify, Meta, Google, Twilio, Sarvam, WhatsApp, etc. |
| [Database Schema](./database/schema.md) | Full relational model + Prisma outline |
| [API Contracts](./api/contracts.md) | REST/OpenAPI surface by module |
| [OpenAPI Skeleton](./api/openapi-skeleton.yaml) | Machine-readable API skeleton |
| [Implementation Roadmap](./roadmap/implementation-roadmap.md) | Phased build plan with approval gates |
| [ADRs](./decisions/) | Architecture Decision Records |

---

## Business Context

### Tenants (Businesses)

1. **Parakkat Jewels** — Offline retail + ecommerce (target ₹10 Cr offline / ₹3 Cr online)
2. **Parakkat Nature Resorts** — Hospitality (occupancy, direct bookings, guest AI)
3. **Future businesses** — Same platform via multi-tenancy

### Operating Principle

One centralized OS where every department works from the same platform. Every customer interaction, order, lead, campaign, employee task, and KPI is available from one dashboard. AI and automation eliminate repetitive manual work.

---

## Approval Gate

**Do not write application code until this design package is approved.**

Reply with:

- `APPROVE DESIGN` — proceed to Phase 0 (monorepo scaffold)
- `REVISE: <notes>` — adjust design, then re-approve
- `APPROVE WITH CHANGES: <notes>` — accept with listed modifications
