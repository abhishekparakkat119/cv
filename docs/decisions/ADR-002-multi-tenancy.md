# ADR-002: Shared-Database Multi-Tenancy with RLS

## Status
Accepted

## Context
Parakkat Group needs multiple businesses (Jewels, Resorts, future) on one platform with strong isolation, shared engineering, and HQ cross-tenant analytics.

## Decision
Use a **shared PostgreSQL database** with `tenant_id` on all business tables and **Row-Level Security**. Application middleware sets `app.tenant_id` per request. Super-admin cross-tenant access is explicit and audited.

## Consequences
- Cost-efficient and operationally simple
- Requires rigorous tenant context discipline
- Schema changes affect all tenants (use feature flags / vertical profiles)
