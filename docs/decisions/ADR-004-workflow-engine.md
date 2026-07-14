# ADR-004: BullMQ for Jobs, Temporal for Durable Workflows

## Status
Accepted

## Context
Need both short async jobs (webhooks, emails) and long multi-day customer journeys with sleeps, retries, and human gates.

## Decision
- **BullMQ + Redis** for high-throughput short jobs
- **Temporal** for durable automation sagas / journey builder execution

## Consequences
- Two orchestration systems to operate
- Best reliability for Make-like automations
- Phase 7 can start with BullMQ sagas if Temporal ops not ready, then migrate definitions
