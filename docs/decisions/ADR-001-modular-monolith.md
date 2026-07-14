# ADR-001: Modular Monolith First

## Status
Accepted

## Context
Parakkat OS spans many domains (CRM, retail, ecommerce, AI, etc.). Microservices early would increase ops cost and slow delivery for a single product team.

## Decision
Build a **NestJS modular monolith** with strict module boundaries and Clean Architecture. Extract services only when a module has independent scale/failure needs (e.g., voice media, notification blast).

## Consequences
- Faster initial development and simpler transactions
- Must enforce package/module boundaries in CI/lint
- Clear extraction path via domain events and adapters
