# 06 — Integration Map

## Principles

1. **Adapter pattern** — each external system behind an interface in the owning module
2. **Idempotent webhooks** — store `external_event_id` + dedupe
3. **Encrypted credentials** — per tenant in `integration_credentials`
4. **Sync state machine** — cursor, last success, error budget, dead-letter
5. **Never block HTTP** on slow partner APIs — enqueue jobs

## Integration Catalog

| System | Direction | Module | Auth | Purpose |
|--------|-----------|--------|------|---------|
| Shopify Admin API + Webhooks | Bi | Ecommerce | OAuth / Admin token | Products, collections, orders, customers, inventory, discounts, abandoned checkouts |
| Meta Marketing API | In | Marketing | OAuth | Campaigns, spend, insights |
| Meta Conversions API | Out | Marketing | Pixel + CAPI token | Server-side conversion events |
| Instagram / Messenger | Bi | Chatbot | Meta Graph | Messaging |
| WhatsApp Cloud API | Bi | Chatbot / Notifications | Meta | Chat + notifications |
| Google Ads | In/Out | Marketing | OAuth | Campaigns, spend, Offline Conversion Import |
| Google Analytics 4 | In | Marketing | Service account | Traffic, ecommerce events |
| Google Merchant Center | Out | Marketing / Ecommerce | OAuth | Product feed |
| Looker Studio | Out | Analytics | Data source / BigQuery later | Executive reporting |
| Twilio Voice | Bi | Voice | Account SID + Auth | Calls, recordings, streams |
| Sarvam AI | Out | Voice | API key | STT / TTS / Indic language |
| OpenAI / Anthropic / Google Gemini | Out | AI Gateway | API keys | LLM inference |
| SMTP / SES | Out | Notifications | SMTP/IAM | Email |
| SMS gateway (MSG91/Twilio) | Out | Notifications | API key | SMS |
| Slack | Out | Notifications | Bot token | Internal alerts |
| Google Maps | Out | Web | Browser key | Store/resort maps |
| S3 | Bi | Platform | IAM | Files, recordings, exports |
| Sentry | Out | Platform | DSN | Errors |
| Push (FCM/APNs) | Out | Notifications | Service creds | Mobile/web push |

## Shopify Sync Detail

### Inbound Webhooks
`products/*`, `orders/*`, `customers/*`, `checkouts/update`, `inventory_levels/update`, `discounts/*`

### Jobs
- Initial backfill (paginated)
- Incremental webhook processing
- Nightly reconciliation (diff by `updated_at`)

### Mapping
Shopify resources map to local entities with `external_id` + `tenant_id` unique constraint.

## Marketing Attribution

```
Touchpoints (Meta/Google/Organic/Direct/Store)
        │
        ▼
Attribution Engine (configurable: last-click, linear, position-based)
        │
        ├── Online conversions (Shopify orders)
        └── Offline conversions (Retail invoices → Google OCI + Meta CAPI)
```

KPIs computed:
- **ROAS** = revenue_attributed / ad_spend
- **MER** = total_revenue / total_ad_spend
- **CAC** = spend / new_customers
- **LTV** = predicted or historical customer value

## Voice Integration Sequence

1. Twilio voice webhook → API
2. Media Streams WebSocket → Voice orchestrator
3. Audio chunks → Sarvam STT
4. Dialog turn → AI Gateway tools
5. TTS audio → Twilio stream
6. On complete: store recording URL, transcript, CRM updates

## Credential Model

```
IntegrationCredential {
  id, tenant_id, provider, auth_type,
  ciphertext, key_id, scopes[],
  status, expires_at, last_validated_at
}
```

Rotation supported without downtime (dual-key window).

## Failure Handling

- Retry with exponential backoff + jitter
- Dead-letter queue + admin UI to replay
- Circuit breaker per provider
- Alert Slack when error rate exceeds threshold
