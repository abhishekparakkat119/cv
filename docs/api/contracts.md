# API Contracts

Base URL: `/api/v1`  
Auth: Bearer JWT or session cookie  
Headers: `Authorization`, `X-Tenant-Id` (required unless super-admin default), `X-Request-Id`

## Conventions

| Item | Rule |
|------|------|
| Format | JSON |
| IDs | UUID |
| Money | integer paise + `currency` |
| Pagination | cursor: `?cursor=&limit=` (max 100) |
| Filtering | `?filter[field]=` + `?from=` `?to=` ISO dates |
| Errors | RFC 7807 Problem Details |
| Idempotency | `Idempotency-Key` on POSTs that create side effects |
| OpenAPI | Generated from NestJS + maintained skeleton |

## Error Shape

```json
{
  "type": "https://parakkat.os/errors/validation",
  "title": "Validation failed",
  "status": 422,
  "detail": "mobile must be E.164",
  "instance": "/api/v1/crm/customers",
  "requestId": "..."
}
```

## Module Endpoints (summary)

### Identity & Tenant
- `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`
- `POST /auth/mfa/verify`, `POST /auth/mfa/setup`
- `GET /me`
- `GET /tenants`, `POST /tenants`, `PATCH /tenants/:id`
- `GET /tenants/:id/locations`, `POST /tenants/:id/locations`
- `GET /users`, `POST /users`, `PATCH /users/:id`
- `PUT /users/:id/roles`

### Dashboard / Analytics
- `GET /analytics/executive-summary?from&to&locationId`
- `GET /analytics/kpis?metrics=revenue,roas,mer,...&grain=day`
- `GET /analytics/stores/ranking`
- `GET /analytics/salespeople/ranking`
- `GET /analytics/compare?dimension=store|product|campaign`
- `POST /analytics/exports` `{ format: pdf|xlsx }`

### CRM
- `GET/POST /crm/customers`
- `GET/PATCH/DELETE /crm/customers/:id`
- `GET /crm/customers/:id/timeline`
- `GET/POST /crm/leads`
- `PATCH /crm/leads/:id/stage`
- `GET/POST /crm/tasks`
- `GET/POST /crm/appointments`
- `POST /crm/customers/:id/communications`
- `POST /crm/customers/merge`

### Ecommerce
- `POST /ecommerce/shopify/connect`
- `POST /ecommerce/shopify/webhooks` (public, HMAC verified)
- `GET /ecommerce/products`, `GET /ecommerce/products/:id`
- `GET /ecommerce/collections`
- `GET /ecommerce/orders`
- `GET /ecommerce/abandoned-carts`
- `GET/POST /ecommerce/coupons`
- `POST /ecommerce/sync/trigger`

### Offline Retail
- `POST /retail/walk-ins`
- `GET /retail/walk-ins`
- `POST /retail/invoices`
- `GET /retail/invoices/:id`
- `PUT /retail/footfall`
- `GET/PUT /retail/targets`
- `GET /retail/performance?locationId&from&to`

### Hospitality
- `GET/POST /hospitality/properties`
- `GET/POST /hospitality/reservations`
- `PATCH /hospitality/reservations/:id/status`
- `GET /hospitality/occupancy`

### Inventory
- `GET /inventory/stock`
- `POST /inventory/movements`
- `GET/POST /inventory/purchase-orders`
- `GET /inventory/vendors`
- `GET /inventory/reorder-suggestions`
- `GET /inventory/ageing`
- `GET /inventory/forecast`

### Marketing
- `POST /marketing/meta/connect`
- `POST /marketing/google/connect`
- `GET /marketing/campaigns`
- `GET /marketing/campaigns/:id/stats`
- `GET /marketing/attribution`
- `GET /marketing/budgets`
- `POST /marketing/conversions/offline`

### Automation
- `GET/POST /automation/workflows`
- `POST /automation/workflows/:id/publish`
- `GET /automation/workflows/:id/runs`
- `POST /automation/workflows/:id/test`
- `GET /automation/templates` (built-in recipes)

### Notifications
- `GET/POST /notifications/templates`
- `POST /notifications/send`
- `GET /notifications/dispatches`

### HR
- `GET/POST /hr/employees`
- `POST /hr/attendance`
- `GET/POST /hr/leave-requests`
- `GET/POST /hr/tasks`
- `GET /hr/kpis`
- `GET/POST /hr/hiring/candidates`

### Finance
- `GET /finance/summary`
- `GET /finance/ledger`
- `GET/POST /finance/expenses`
- `GET /finance/cashflow`
- `GET /finance/tax-reports`

### Reports
- `GET/POST /reports/definitions`
- `POST /reports/run`
- `GET /reports/runs/:id`
- `POST /reports/schedule`

### AI Assistant
- `POST /ai/assistant/chat` (SSE stream)
- `GET /ai/assistant/conversations`
- `GET /ai/recommendations`
- `POST /ai/jobs/churn|demand|revenue|anomalies`

### Voice
- `POST /voice/twilio/voice` (webhook)
- `POST /voice/twilio/status` (webhook)
- `WS /voice/media-stream`
- `POST /voice/outbound/campaigns`
- `GET /voice/calls/:id`

### Chatbot
- `POST /chatbot/web/sessions`
- `POST /chatbot/web/messages`
- `POST /chatbot/whatsapp/webhook`
- `POST /chatbot/meta/webhook`
- `POST /chatbot/sessions/:id/handoff`

### Audit & Security
- `GET /audit/logs`
- `GET /security/sessions`
- `POST /security/api-keys`

## Representative Payload Examples

### Create Customer

`POST /crm/customers`

```json
{
  "firstName": "Ananya",
  "lastName": "Nair",
  "mobile": "+919876543210",
  "email": "ananya@example.com",
  "locationId": "018f...",
  "salespersonId": "018f...",
  "consentWhatsapp": true,
  "notes": "Interested in bridal set"
}
```

### Executive Summary

`GET /analytics/executive-summary?from=2026-07-01&to=2026-07-13`

```json
{
  "tenantId": "018f...",
  "range": { "from": "2026-07-01", "to": "2026-07-13" },
  "revenue": { "total": 1850000000, "offline": 1600000000, "online": 250000000, "currency": "INR" },
  "profit": { "value": 320000000, "currency": "INR" },
  "marketing": { "roas": 3.4, "mer": 8.1, "cac": 45000, "currency": "INR" },
  "customers": { "ltv": 12500000, "retentionRate": 0.42, "repeatPurchaseRate": 0.31 },
  "retail": { "footfall": 4820, "conversionRate": 0.28, "avgBilling": 18500000 },
  "inventory": { "skuInStock": 12450, "stockoutRisk": 86 },
  "aiRecommendations": [
    { "id": "...", "title": "Increase Meta budget on bridal lookalike", "impact": "high" }
  ]
}
```

### AI Chat

`POST /ai/assistant/chat`

```json
{
  "conversationId": null,
  "message": "What was yesterday's revenue for Thrissur store vs online?"
}
```

SSE events: `message.delta`, `tool.started`, `tool.result`, `message.completed`, `error`

### Built-in Automation Recipe: Post Purchase

```json
{
  "name": "Post Purchase Journey",
  "triggerType": "CustomerPurchased",
  "graph": {
    "nodes": [
      { "id": "n1", "type": "action", "action": "crm.updateCustomer" },
      { "id": "n2", "type": "action", "action": "finance.ensureInvoice" },
      { "id": "n3", "type": "action", "action": "notify.whatsapp", "template": "order_thanks" },
      { "id": "n4", "type": "delay", "duration": "P3D" },
      { "id": "n5", "type": "action", "action": "notify.whatsapp", "template": "review_request" },
      { "id": "n6", "type": "delay", "duration": "P2D" },
      { "id": "n7", "type": "action", "action": "notify.whatsapp", "template": "referral_request" },
      { "id": "n8", "type": "action", "action": "crm.crossSellRecommend" },
      { "id": "n9", "type": "action", "action": "loyalty.addPoints" }
    ],
    "edges": [["n1","n2"],["n2","n3"],["n3","n4"],["n4","n5"],["n5","n6"],["n6","n7"],["n7","n8"],["n8","n9"]]
  }
}
```

## Versioning & Compatibility

- URL versioned (`/v1`)
- Additive changes preferred
- Deprecations announced with `Sunset` header
- Webhook signatures required for all public ingress
