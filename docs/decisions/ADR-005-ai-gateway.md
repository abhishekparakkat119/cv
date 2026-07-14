# ADR-005: Central AI Gateway with Tool Calling

## Status
Accepted

## Context
Multiple AI surfaces (assistant, voice, chatbot, predictions) must share models, guardrails, tenant scope, and cost controls. Freeform LLM answers over business numbers are unsafe.

## Decision
All AI traffic goes through **`apps/ai-gateway`**. Business answers use **authorized tools** over tenant-scoped APIs/queries. Multi-model routing (OpenAI, Claude, Gemini, Sarvam for voice).

## Consequences
- Consistent safety and observability
- Extra network hop (mitigate via colocated deploy)
- Tool registry becomes a core platform contract
