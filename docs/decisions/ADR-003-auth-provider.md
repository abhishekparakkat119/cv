# ADR-003: Auth.js First (Clerk Optional)

## Status
Accepted

## Context
Need production auth with MFA, SSO potential, and staff login. Clerk is excellent DX but adds vendor cost/lock-in.

## Decision
Start with **Auth.js** (credentials + TOTP MFA + Google SSO). Keep interfaces auth-provider-agnostic so Clerk can replace if org management needs demand it.

## Consequences
- More in-house auth work initially
- Lower recurring cost
- Clear migration path via `IdentityProvider` port
