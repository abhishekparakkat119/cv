# Database Schema

## Conventions

- UUIDv7 primary keys (`id`)
- `tenant_id` on all tenant-scoped tables
- `created_at`, `updated_at` timestamps (timestamptz)
- Soft delete via `deleted_at` where applicable
- Money as `bigint` minor units (paise) + `currency` (default `INR`)
- Phone as E.164 text
- Indexes on `(tenant_id, ...)` for all hot paths
- RLS enabled on tenant tables

## ER Overview (logical)

```
tenants ─┬─ locations ─┬─ retail_* 
         │             └─ hospitality_*
         ├─ users / role_bindings
         ├─ customers ─┬─ leads, tasks, appointments
         │             ├─ communications
         │             └─ loyalty_accounts
         ├─ products / variants / inventory_*
         ├─ orders (ecommerce) / retail_invoices
         ├─ campaigns / attribution_*
         ├─ workflow_* 
         ├─ employees / hr_*
         ├─ finance_*
         ├─ ai_* / voice_calls / chat_sessions
         └─ audit_logs
```

## Core Tables

### Identity & Tenant

```prisma
model Tenant {
  id              String   @id @db.Uuid
  slug            String   @unique
  name            String
  verticalProfile String   // retail_jewelry | hospitality | generic
  status          String   // active | suspended
  timezone        String   @default("Asia/Kolkata")
  currency        String   @default("INR")
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  deletedAt       DateTime?
}

model Location {
  id        String   @id @db.Uuid
  tenantId  String   @db.Uuid
  code      String
  name      String
  type      String   // store | resort | warehouse | office
  address   Json?
  geo       Json?    // lat/lng
  status    String
  // unique (tenantId, code)
}

model User {
  id           String   @id @db.Uuid
  email        String   @unique
  name         String
  phone        String?
  status       String
  mfaEnabled   Boolean  @default(false)
  passwordHash String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}

model Role {
  id          String @id @db.Uuid
  code        String @unique
  name        String
  description String?
}

model Permission {
  id   String @id @db.Uuid
  code String @unique // crm.customer.read
}

model RolePermission {
  roleId       String @db.Uuid
  permissionId String @db.Uuid
  @@id([roleId, permissionId])
}

model RoleBinding {
  id         String  @id @db.Uuid
  userId     String  @db.Uuid
  tenantId   String  @db.Uuid
  roleId     String  @db.Uuid
  locationId String? @db.Uuid // optional scope
  @@unique([userId, tenantId, roleId, locationId])
}
```

### CRM

```prisma
model Customer {
  id                String    @id @db.Uuid
  tenantId          String    @db.Uuid
  firstName         String?
  lastName          String?
  mobile            String?   // E.164
  email             String?
  address           Json?
  salespersonId     String?   @db.Uuid
  executiveId       String?   @db.Uuid
  loyaltyPoints     Int       @default(0)
  lifetimeValue     BigInt    @default(0) // paise
  lastCommunicationAt DateTime?
  notes             String?
  consentWhatsapp   Boolean   @default(false)
  consentSms        Boolean   @default(false)
  consentEmail      Boolean   @default(false)
  consentCall       Boolean   @default(false)
  metadata          Json?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
  deletedAt         DateTime?
  // unique(tenantId, mobile) where mobile not null
  // unique(tenantId, email) where email not null
}

model Lead {
  id           String   @id @db.Uuid
  tenantId     String   @db.Uuid
  customerId   String?  @db.Uuid
  title        String?
  source       String?  // walkin | whatsapp | meta | google | voice | web
  stage        String   // new | contacted | qualified | appointment | won | lost
  score        Int?
  ownerId      String?  @db.Uuid
  locationId   String?  @db.Uuid
  expectedValue BigInt?
  nextFollowUpAt DateTime?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}

model Task {
  id          String   @id @db.Uuid
  tenantId    String   @db.Uuid
  title       String
  description String?
  status      String   // open | done | cancelled
  dueAt       DateTime?
  assigneeId  String?  @db.Uuid
  customerId  String?  @db.Uuid
  leadId      String?  @db.Uuid
  createdById String?  @db.Uuid
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Appointment {
  id          String   @id @db.Uuid
  tenantId    String   @db.Uuid
  customerId  String?  @db.Uuid
  leadId      String?  @db.Uuid
  locationId  String?  @db.Uuid
  startsAt    DateTime
  endsAt      DateTime
  status      String   // scheduled | completed | no_show | cancelled
  channel     String?  // phone | whatsapp | walkin | web
  notes       String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Communication {
  id           String   @id @db.Uuid
  tenantId     String   @db.Uuid
  customerId   String?  @db.Uuid
  channel      String   // whatsapp | call | email | chat | note | sms
  direction    String   // inbound | outbound | internal
  subject      String?
  body         String?
  externalId   String?
  metadata     Json?
  occurredAt   DateTime
  createdAt    DateTime @default(now())
}

model WishlistItem {
  id         String   @id @db.Uuid
  tenantId   String   @db.Uuid
  customerId String   @db.Uuid
  productId  String?  @db.Uuid
  variantId  String?  @db.Uuid
  notes      String?
  createdAt  DateTime @default(now())
}
```

### Ecommerce

```prisma
model Product {
  id         String   @id @db.Uuid
  tenantId   String   @db.Uuid
  externalId String?  // Shopify
  title      String
  status     String
  vendor     String?
  productType String?
  tags       String[]
  images     Json?
  metadata   Json?
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  @@unique([tenantId, externalId])
}

model ProductVariant {
  id         String  @id @db.Uuid
  tenantId   String  @db.Uuid
  productId  String  @db.Uuid
  externalId String?
  sku        String?
  barcode    String?
  title      String?
  price      BigInt
  compareAtPrice BigInt?
  cost       BigInt?
  weightGrams Int?
  @@unique([tenantId, externalId])
}

model Collection {
  id         String  @id @db.Uuid
  tenantId   String  @db.Uuid
  externalId String?
  title      String
  handle     String?
  @@unique([tenantId, externalId])
}

model EcommerceOrder {
  id              String   @id @db.Uuid
  tenantId        String   @db.Uuid
  externalId      String?
  orderNumber     String?
  customerId      String?  @db.Uuid
  financialStatus String?
  fulfillmentStatus String?
  currency        String   @default("INR")
  subtotal        BigInt
  discountTotal   BigInt
  taxTotal        BigInt
  shippingTotal   BigInt
  grandTotal      BigInt
  placedAt        DateTime?
  raw             Json?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  @@unique([tenantId, externalId])
}

model AbandonedCart {
  id           String   @id @db.Uuid
  tenantId     String   @db.Uuid
  externalId   String?
  customerId   String?  @db.Uuid
  email        String?
  mobile       String?
  cartTotal    BigInt
  itemCount    Int
  recoveredAt  DateTime?
  abandonedAt  DateTime
  raw          Json?
}
```

### Offline Retail

```prisma
model WalkIn {
  id             String   @id @db.Uuid
  tenantId       String   @db.Uuid
  locationId     String   @db.Uuid
  customerId     String?  @db.Uuid
  salespersonId  String?  @db.Uuid
  arrivedAt      DateTime
  purpose        String?
  converted      Boolean  @default(false)
  invoiceId      String?  @db.Uuid
  notes          String?
}

model RetailInvoice {
  id            String   @id @db.Uuid
  tenantId      String   @db.Uuid
  locationId    String   @db.Uuid
  invoiceNumber String
  customerId    String?  @db.Uuid
  salespersonId String?  @db.Uuid
  currency      String   @default("INR")
  subtotal      BigInt
  discountTotal BigInt
  taxTotal      BigInt
  grandTotal    BigInt
  issuedAt      DateTime
  status        String   // issued | void | returned
  @@unique([tenantId, invoiceNumber])
}

model RetailInvoiceLine {
  id        String @id @db.Uuid
  invoiceId String @db.Uuid
  tenantId  String @db.Uuid
  variantId String? @db.Uuid
  sku       String?
  title     String
  qty       Int
  unitPrice BigInt
  discount  BigInt
  tax       BigInt
  lineTotal BigInt
}

model FootfallSnapshot {
  id         String   @id @db.Uuid
  tenantId   String   @db.Uuid
  locationId String   @db.Uuid
  date       DateTime @db.Date
  count      Int
  source     String   // manual | sensor | estimated
  @@unique([tenantId, locationId, date])
}

model SalesTarget {
  id         String   @id @db.Uuid
  tenantId   String   @db.Uuid
  locationId String?  @db.Uuid
  userId     String?  @db.Uuid // salesperson
  periodType String   // daily | monthly
  periodStart DateTime @db.Date
  targetAmount BigInt
  @@unique([tenantId, locationId, userId, periodType, periodStart])
}
```

### Hospitality (Nature Resorts)

```prisma
model Property {
  id       String @id @db.Uuid
  tenantId String @db.Uuid
  locationId String @db.Uuid
  name     String
}

model RoomType {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  propertyId String @db.Uuid
  name       String
  capacity   Int
  baseRate   BigInt
}

model Reservation {
  id           String   @id @db.Uuid
  tenantId     String   @db.Uuid
  propertyId   String   @db.Uuid
  customerId   String?  @db.Uuid
  channel      String   // direct | ota | walkin | phone | ai
  status       String   // inquiry | confirmed | checked_in | checked_out | cancelled
  checkIn      DateTime @db.Date
  checkOut     DateTime @db.Date
  adults       Int
  children     Int      @default(0)
  grandTotal   BigInt
  sourceOta    String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}
```

### Inventory

```prisma
model Warehouse {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  locationId String? @db.Uuid
  name       String
  code       String
}

model StockItem {
  id          String @id @db.Uuid
  tenantId    String @db.Uuid
  warehouseId String @db.Uuid
  variantId   String @db.Uuid
  onHand      Int
  reserved    Int    @default(0)
  reorderPoint Int?
  @@unique([warehouseId, variantId])
}

model StockMovement {
  id          String   @id @db.Uuid
  tenantId    String   @db.Uuid
  warehouseId String   @db.Uuid
  variantId   String   @db.Uuid
  qtyDelta    Int
  reason      String   // sale | purchase | transfer | adjustment | return
  referenceType String?
  referenceId String?
  occurredAt  DateTime
}

model Vendor {
  id       String @id @db.Uuid
  tenantId String @db.Uuid
  name     String
  contact  Json?
}

model PurchaseOrder {
  id        String @id @db.Uuid
  tenantId  String @db.Uuid
  vendorId  String @db.Uuid
  status    String
  orderedAt DateTime?
  expectedAt DateTime?
  total     BigInt?
}
```

### Marketing

```prisma
model AdAccount {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  platform   String // meta | google
  externalId String
  name       String?
  @@unique([tenantId, platform, externalId])
}

model Campaign {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  adAccountId String @db.Uuid
  externalId String?
  name       String
  status     String?
  objective  String?
}

model CampaignDailyStat {
  id         String   @id @db.Uuid
  tenantId   String   @db.Uuid
  campaignId String   @db.Uuid
  date       DateTime @db.Date
  spend      BigInt
  impressions BigInt
  clicks     BigInt
  conversions BigInt
  revenueAttributed BigInt @default(0)
  @@unique([campaignId, date])
}

model ConversionEvent {
  id         String   @id @db.Uuid
  tenantId   String   @db.Uuid
  customerId String?  @db.Uuid
  orderId    String?  @db.Uuid
  invoiceId  String?  @db.Uuid
  eventName  String
  value      BigInt?
  currency   String   @default("INR")
  platform   String?  // meta_capi | google_oci | internal
  occurredAt DateTime
  payload    Json?
}
```

### Automation

```prisma
model WorkflowDefinition {
  id          String @id @db.Uuid
  tenantId    String @db.Uuid
  name        String
  description String?
  status      String // draft | published | archived
  triggerType String
  graph       Json   // nodes + edges
  version     Int    @default(1)
}

model WorkflowRun {
  id           String @id @db.Uuid
  tenantId     String @db.Uuid
  definitionId String @db.Uuid
  status       String // running | succeeded | failed | cancelled
  triggerPayload Json?
  startedAt    DateTime
  finishedAt   DateTime?
  temporalWorkflowId String?
}
```

### Notifications

```prisma
model NotificationTemplate {
  id       String @id @db.Uuid
  tenantId String @db.Uuid
  channel  String
  code     String
  locale   String @default("en-IN")
  subject  String?
  body     String
  @@unique([tenantId, channel, code, locale])
}

model NotificationDispatch {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  channel    String
  toAddress  String
  templateId String?
  status     String
  providerMessageId String?
  error      String?
  createdAt  DateTime @default(now())
  sentAt     DateTime?
}
```

### HR

```prisma
model Employee {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  userId     String? @db.Uuid
  employeeCode String?
  name       String
  department String?
  designation String?
  locationId String? @db.Uuid
  status     String
  joinedAt   DateTime?
}

model AttendanceRecord {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  employeeId String @db.Uuid
  date       DateTime @db.Date
  checkInAt  DateTime?
  checkOutAt DateTime?
  status     String // present | absent | leave | holiday
}

model LeaveRequest {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  employeeId String @db.Uuid
  type       String
  startDate  DateTime @db.Date
  endDate    DateTime @db.Date
  status     String
  reason     String?
}
```

### Finance

```prisma
model LedgerEntry {
  id          String   @id @db.Uuid
  tenantId    String   @db.Uuid
  accountCode String
  direction   String   // debit | credit
  amount      BigInt
  currency    String   @default("INR")
  memo        String?
  referenceType String?
  referenceId String?
  occurredAt  DateTime
}

model Expense {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  category   String
  amount     BigInt
  incurredAt DateTime
  vendorName String?
  notes      String?
}
```

### Analytics

```prisma
model KpiSnapshot {
  id         String   @id @db.Uuid
  tenantId   String   @db.Uuid
  locationId String?  @db.Uuid
  metric     String   // revenue | profit | roas | mer | cac | ltv | footfall | conversion_rate ...
  grain      String   // hour | day | week | month
  periodStart DateTime
  valueNum   Decimal? @db.Decimal(20, 6)
  valueInt   BigInt?
  dimensions Json?
  @@unique([tenantId, locationId, metric, grain, periodStart])
}
```

### AI / Voice / Chat

```prisma
model AiConversation {
  id        String @id @db.Uuid
  tenantId  String @db.Uuid
  userId    String @db.Uuid
  title     String?
  createdAt DateTime @default(now())
}

model AiMessage {
  id             String @id @db.Uuid
  conversationId String @db.Uuid
  role           String // user | assistant | tool
  content        String
  toolName       String?
  tokenIn        Int?
  tokenOut       Int?
  createdAt      DateTime @default(now())
}

model VoiceCall {
  id           String @id @db.Uuid
  tenantId     String @db.Uuid
  customerId   String? @db.Uuid
  twilioCallSid String? @unique
  direction    String
  language     String?
  status       String
  recordingUrl String?
  transcript   String?
  startedAt    DateTime?
  endedAt      DateTime?
}

model ChatSession {
  id         String @id @db.Uuid
  tenantId   String @db.Uuid
  customerId String? @db.Uuid
  channel    String // web | whatsapp | instagram | messenger
  status     String
  assigneeId String? @db.Uuid
  createdAt  DateTime @default(now())
}
```

### Platform

```prisma
model IntegrationCredential {
  id        String @id @db.Uuid
  tenantId  String @db.Uuid
  provider  String
  authType  String
  ciphertext Bytes
  keyId     String
  status    String
  metadata  Json?
  @@unique([tenantId, provider])
}

model OutboxEvent {
  id          String   @id @db.Uuid
  tenantId    String?  @db.Uuid
  eventType   String
  payload     Json
  status      String   // pending | published | failed
  createdAt   DateTime @default(now())
  publishedAt DateTime?
}

model AuditLog {
  id         String   @id @db.Uuid
  tenantId   String?  @db.Uuid
  actorUserId String? @db.Uuid
  action     String
  entityType String
  entityId   String?
  before     Json?
  after      Json?
  ip         String?
  userAgent  String?
  requestId  String?
  createdAt  DateTime @default(now())
}
```

## Indexing Priorities

1. `(tenant_id, created_at DESC)` on transactional tables
2. Customer search: mobile, email, name trigram / Meilisearch
3. Orders/invoices by `issued_at` / `placed_at`
4. KPI snapshots unique key as above
5. Communications by `(tenant_id, customer_id, occurred_at DESC)`

## Migrations Strategy

- Prisma Migrate in `packages/database`
- Expand/contract for breaking changes
- Seed scripts for roles, permissions, demo tenants (Jewels + Resorts)
