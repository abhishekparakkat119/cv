# 05 — AI Architecture

## Goals

Provide a unified intelligence layer that:

1. Answers natural-language business questions (AI Assistant)
2. Handles voice calls (Twilio + Sarvam AI)
3. Runs omnichannel chatbots (Web, WhatsApp, Instagram, Messenger)
4. Produces predictions (churn, demand, revenue, anomalies)
5. Generates content (reports, SOPs, marketing copy, summaries)

## AI Gateway (`apps/ai-gateway`)

Central service for model routing, tool execution, cost control, and safety.

```
Client / API / Voice / Chat
          │
          ▼
    AI Gateway
    ├── Router (intent → model)
    ├── Tool Registry (SQL-safe queries, CRM actions)
    ├── RAG (SOPs, product catalog, FAQs)
    ├── Guardrails (PII, tenant scope, spend caps)
    └── Observability (tokens, latency, quality)
```

### Model Routing

| Workload | Primary | Fallback |
|----------|---------|----------|
| Business Q&A / tool calling | GPT-4.1 / Claude Sonnet | Gemini Pro |
| Long document / SOP gen | Claude Opus / Sonnet | GPT |
| Cheap classification / routing | Gemini Flash / GPT mini | — |
| Indic speech-to-text / TTS | Sarvam AI | — |
| Indic NLU for voice | Sarvam + LLM post-process | — |
| Image analysis (jewelry/product) | GPT-4o / Gemini Vision | Claude |

All calls tagged with `tenant_id`, `feature`, `user_id` for cost attribution.

## AI Assistant

### Capabilities
- Yesterday/period revenue, profit, offline vs online
- Top products, store ranking, salesperson ranking
- Campaign ROAS / MER / CAC / LTV
- Inventory status & stockouts
- Customer insights & retention
- Recommendations (actions with rationale)

### Design
- **RAG + Tools**, not freeform hallucination over numbers
- Tools execute **authorized, tenant-scoped** read queries / use cases
- Answers cite metric definitions and time range
- Chat history stored in `ai_conversations`
- Streaming responses over SSE / WebSocket

### Example Tool Contracts
- `get_kpi_summary(range, locationId?)`
- `get_top_products(range, limit, channel)`
- `get_campaign_performance(range, platform?)`
- `get_inventory_alerts(warehouseId?)`
- `get_customer_insight(customerId)`
- `create_task(...)` (write tools require confirmation for destructive ops)

## Voice Agent (Twilio + Sarvam)

### Call Flow
```
PSTN → Twilio → Webhook → Voice Orchestrator
  → Sarvam STT (language detect)
  → Intent / Dialog Manager (LLM + state machine)
  → Tools (CRM, orders, appointments)
  → Sarvam TTS
  → Twilio media stream
  → Recording to S3 + CRM Communication
```

### Features
- Inbound: store info, order tracking, appointment booking, FAQs
- Outbound: follow-ups, lead qualification, appointment reminders
- Languages: English, Hindi, Malayalam, Tamil, Kannada, Telugu
- Human transfer (warm handoff to CX queue)
- Call recording + transcript
- Automatic CRM updates (lead stage, notes, tasks)

### Dialog Safety
- Confirm identity via phone + OTP for order details
- Never invent order status; tool lookup only
- Escalation triggers: anger, payment disputes, VIP tags

## Chatbot

### Channels
- Website widget
- WhatsApp Business API
- Instagram DM
- Facebook Messenger

### Shared Conversation Engine
Same dialog manager as voice (text mode), channel adapters for send/receive.

### Capabilities
Product recommendations, FAQs, order tracking, appointment booking, lead capture, human escalation.

## Predictive / Analytical AI

| Feature | Input | Output | Cadence |
|---------|-------|--------|---------|
| Churn prediction | RFM + engagement | Risk score + reasons | Daily |
| Demand forecast | Sales history + seasonality | SKU/location demand | Daily/Weekly |
| Revenue forecast | Sales + pipeline + ads | Projection bands | Daily |
| Anomaly detection | KPI time series | Alerts | Hourly |
| Marketing waste | Spend vs conversions | Waste score / pause recs | Daily |
| Product recommend | Purchase + browse | Ranked SKUs | Realtime |
| Meeting summarize | Transcript | Notes + actions | On demand |
| SOP / report / copy gen | Prompts + context | Documents | On demand |

Models start as **gradient boosting / classical ML** for tabular forecasts where appropriate, with LLM wrappers for explanation. Deep learning introduced when data volume justifies.

## Data for AI

- Feature store tables in Postgres (v1): `ai_features_*`
- Training jobs via BullMQ cron; artifacts in S3
- Strict tenant separation in features and embeddings
- Embeddings: product catalog, FAQs, SOPs per tenant (pgvector or Meilisearch hybrid)

## Cost & Governance

- Per-tenant monthly AI budget soft/hard caps
- Cache frequent identical KPI questions (Redis)
- Prompt/version registry with eval harness
- Human feedback thumbs for assistant quality
