# 04 — Security & Multi-Tenancy

## Authentication

**Primary:** Auth.js (NextAuth) or Clerk  
**Recommendation:** Start with **Auth.js + credentials/OTP + Google Workspace SSO** for cost control; evaluate Clerk if SSO/org features become blocking.

### Flows
- Email + password (staff) with forced MFA for privileged roles
- Magic link / OTP for store associates (optional)
- OAuth SSO (Google Workspace) for HQ users
- Service accounts / API keys for integrations (hashed, scoped, rotatable)

### Tokens
- Short-lived access JWT (15m) containing: `sub`, `tenant_ids[]`, `active_tenant_id`, `roles[]`, `permissions[]`
- Refresh token rotation (httpOnly secure cookie)
- Impersonation tokens for support (audited)

## Authorization (RBAC)

### Role Catalog (seed)

| Role | Scope | Capabilities |
|------|-------|--------------|
| `super_admin` | Group | All tenants, integrations, billing |
| `tenant_admin` | Tenant | Full tenant config, users |
| `executive` | Tenant | Dashboards, reports, AI (read-heavy) |
| `store_manager` | Location | Retail ops, staff targets, inventory view |
| `salesperson` | Location | CRM own leads, invoices, walk-ins |
| `ecommerce_manager` | Tenant | Shopify, catalogs, coupons |
| `marketing_manager` | Tenant | Ads, campaigns, attribution |
| `finance` | Tenant | Finance module R/W |
| `hr_manager` | Tenant | HR module |
| `cx_agent` | Tenant | CRM + chatbot/voice inbox |
| `viewer` | Tenant | Read-only dashboards |

Permissions are fine-grained strings: `crm.customer.read`, `crm.customer.write`, `finance.invoice.export`, etc.

### Enforcement Layers
1. NestJS `PermissionGuard` on controllers
2. Application use-case asserts capability
3. PostgreSQL RLS on `tenant_id`
4. UI hides unauthorized nav (never sole control)

## Tenant Isolation

```sql
-- Example RLS policy pattern
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON customers
  USING (tenant_id = current_setting('app.tenant_id')::uuid);
```

API middleware:

```
SET LOCAL app.tenant_id = '<uuid>';
SET LOCAL app.user_id = '<uuid>';
```

Cross-tenant queries allowed only for `super_admin` via explicit bypass role and audited.

## Encryption & Secrets

| Data | Method |
|------|--------|
| Disk (RDS/S3) | AWS KMS AES-256 |
| Integration secrets | Envelope encryption; stored ciphertext in DB |
| PII fields (optional) | Application-level encryption for national ID etc. |
| Call recordings | S3 SSE-KMS + signed URLs |
| Secrets in runtime | AWS Secrets Manager → env injection |

## Audit & Activity

Every mutation records:

- `actor_user_id`, `tenant_id`, `action`, `entity_type`, `entity_id`
- `before` / `after` (JSON diff, PII-redacted where required)
- `ip`, `user_agent`, `request_id`, `timestamp`

Retention: 2+ years for financial/audit; configurable per tenant.

## MFA

- TOTP (authenticator apps) required for: `super_admin`, `tenant_admin`, `finance`
- Backup codes hashed at rest
- Step-up MFA for: export PII, delete customer, change integrations, role grants

## Network & App Security

- Cloudflare WAF + bot protection
- Rate limiting (Redis) per IP / user / API key
- CORS allowlist
- Helmet / secure headers
- CSRF for cookie sessions
- Input validation (Zod / class-validator)
- File upload scanning + type allowlist
- Dependency scanning in CI

## Backups

- RDS automated daily + PITR
- S3 versioning for critical buckets
- Quarterly restore drills documented
- Encrypted backup copies in secondary region

## Compliance Posture (India-ready)

- Consent flags on Customer for WhatsApp/SMS/call marketing
- DPDP-aware data subject export/delete workflows
- Call recording disclosure prompts in voice agent
- Least-privilege IAM for AWS roles
