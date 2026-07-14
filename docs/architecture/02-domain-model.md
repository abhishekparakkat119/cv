# 02 — Domain Model (DDD)

## Ubiquitous Language (selected)

| Term | Meaning |
|------|---------|
| **Tenant** | A business unit under Parakkat Group (e.g., Jewels, Resorts) |
| **Location** | Physical store or resort property |
| **Customer** | Unified person across online + offline + resort |
| **Lead** | Prospective customer in pipeline |
| **Opportunity** | Qualified lead with expected value / stage |
| **Invoice** | Offline retail sale document |
| **Order** | Ecommerce (Shopify) or resort booking order |
| **Walk-in** | Store visit event (with or without purchase) |
| **Footfall** | Count of visitors for a location/period |
| **Journey** | Automation workflow instance for a customer |
| **Conversation** | Chat or call thread with a customer |
| **Agent Session** | AI voice/chat interaction |

## Bounded Context Map

```
[Identity] ──provides──▶ all contexts
[Tenant] ──scopes──▶ all contexts
[CRM] ◀──syncs──▶ [Ecommerce] ◀──Shopify──
[CRM] ◀──updates──▶ [Offline Retail]
[CRM] ◀──guest──▶ [Hospitality]
[Inventory] ◀──deduct──▶ [Ecommerce] + [Offline Retail]
[Finance] ◀──posts──▶ Sales from Retail / Ecommerce / Hospitality
[Marketing] ◀──attribution──▶ Orders + Offline Conversions
[Automation] ◀──listens──▶ Domain Events from all
[AI Core] ◀──reads──▶ Analytics projections + CRM
[Voice/Chat] ──writes──▶ CRM Conversations + Leads
[HR] ──links──▶ Salesperson performance (Retail)
[Notifications] ◀──invoked──▶ Automation + System
[Audit] ◀──observes──▶ all mutations
```

## Core Aggregates by Context

### Identity & Access
- `User` (root)
- `Role`, `Permission`, `RoleBinding`
- `Session`, `MfaDevice`, `ApiKey`

### Tenant & Org
- `Tenant` (root)
- `Location`, `Brand`
- `TenantSettings`, `IntegrationCredential` (encrypted)

### CRM
- `Customer` (root) — identity merge key: phone E.164 + email
- `Lead` (root)
- `Task`, `Reminder`, `Appointment`
- `Communication` (WhatsApp/Call/Email/Chat note)
- `LoyaltyAccount`

**Invariants**
- One canonical Customer per phone within a tenant (merge duplicates)
- Lifetime Value recomputed from closed sales only
- Communication append-only

### Ecommerce
- `Product`, `Collection`, `InventoryLevel`
- `Order` (root) — source of truth mirrored from Shopify
- `AbandonedCart`, `Coupon`, `Discount`
- `WishlistItem`

**Invariants**
- Shopify `external_id` unique per tenant
- Order financials immutable after sync (corrections via adjustments)

### Offline Retail
- `WalkIn` (root)
- `RetailInvoice` (root)
- `SalesTarget` (daily/monthly per location/salesperson)
- `FootfallSnapshot`
- `SalespersonShift`

**Invariants**
- Invoice total = sum(line items) − discounts + tax
- Conversion % = invoices / walk-ins (same location/day)

### Hospitality
- `Property`, `RoomType`, `Room`
- `Reservation` (root)
- `GuestStay`, `RatePlan`
- `OccupancySnapshot`

### Inventory
- `SKU` / `Variant`
- `Warehouse`, `StockMovement`
- `PurchaseOrder` (root)
- `Vendor`
- `ReorderRule`

### Finance
- `LedgerEntry`
- `Expense`, `RevenueRecognition`
- `TaxReportPeriod`
- `CashFlowSnapshot`

### Marketing
- `Campaign`, `AdAccount`, `AdSet`, `Ad`
- `AttributionTouchpoint`
- `BudgetAllocation`
- `ConversionEvent` (online + offline)

### Automation
- `WorkflowDefinition` (root) — graph of nodes
- `WorkflowVersion`
- `WorkflowRun` (root)
- `WorkflowStepRun`

### Notifications
- `NotificationTemplate`
- `NotificationDispatch`
- `ChannelProviderConfig`

### HR
- `Employee` (root) — may link to `User`
- `AttendanceRecord`, `LeaveRequest`
- `EmployeeTask`, `KpiScore`
- `HiringCandidate`, `TrainingRecord`

### AI
- `AiConversation`
- `AiRecommendation`
- `PredictionJob` (churn, demand, revenue)
- `VoiceCall`, `ChatSession`

### Analytics / Reports
- `KpiSnapshot` (materialized)
- `ReportDefinition`, `ReportRun`
- `ExportJob`

## Domain Events (selected)

| Event | Emitted By | Consumers |
|-------|------------|-----------|
| `CustomerCreated` | CRM | Search, Marketing audiences |
| `CustomerPurchased` | Retail / Ecommerce | Automation, Loyalty, Finance, AI LTV |
| `LeadStageChanged` | CRM | Automation, Notifications |
| `OrderSynced` | Ecommerce | Inventory, CRM, Finance, Marketing OCI |
| `CartAbandoned` | Ecommerce | Automation recovery |
| `AppointmentBooked` | CRM / Voice / Chat | Notifications, Calendar |
| `InvoiceIssued` | Offline Retail | Finance, Inventory, Automation |
| `StockBelowReorder` | Inventory | Automation, Notifications, PO suggestions |
| `CampaignSpendUpdated` | Marketing | Analytics ROAS |
| `CallCompleted` | Voice | CRM communication log |
| `WorkflowFailed` | Automation | Alerts, retry policies |
| `AnomalyDetected` | AI | Notifications, Dashboard |

## Customer Identity Resolution

1. Normalize phone to E.164; email to lowercase.
2. Match order: exact phone → exact email → Shopify customer id → fuzzy name+location (manual merge).
3. Merge produces `CustomerMerge` audit record; survivor keeps history.

## Soft Deletes & Audit

- Business entities use `deleted_at` (soft delete).
- Financial and communication records are never hard-deleted.
- All mutations emit `AuditLog` entries.
