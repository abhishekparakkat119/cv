CREATE TABLE "ad_accounts" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "platform" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ad_accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "campaigns" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "ad_account_id" UUID NOT NULL,
    "external_id" TEXT,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "objective" TEXT,
    "channel" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "campaign_daily_stats" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "spend" BIGINT NOT NULL DEFAULT 0,
    "impressions" BIGINT NOT NULL DEFAULT 0,
    "clicks" BIGINT NOT NULL DEFAULT 0,
    "conversions" BIGINT NOT NULL DEFAULT 0,
    "revenue_attributed" BIGINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "campaign_daily_stats_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "conversion_events" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "customer_id" UUID,
    "order_id" UUID,
    "invoice_id" UUID,
    "event_name" TEXT NOT NULL,
    "value" BIGINT,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "platform" TEXT,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "provider_message_id" TEXT,
    "error" TEXT,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "payload" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "conversion_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "marketing_budgets" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "platform" TEXT,
    "period_type" TEXT NOT NULL,
    "period_start" DATE NOT NULL,
    "amount" BIGINT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "marketing_budgets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ad_accounts_tenant_id_platform_external_id_key" ON "ad_accounts"("tenant_id", "platform", "external_id");
CREATE INDEX "ad_accounts_tenant_id_platform_idx" ON "ad_accounts"("tenant_id", "platform");
CREATE UNIQUE INDEX "campaigns_tenant_id_external_id_key" ON "campaigns"("tenant_id", "external_id");
CREATE INDEX "campaigns_tenant_id_status_idx" ON "campaigns"("tenant_id", "status");
CREATE INDEX "campaigns_ad_account_id_idx" ON "campaigns"("ad_account_id");
CREATE UNIQUE INDEX "campaign_daily_stats_campaign_id_date_key" ON "campaign_daily_stats"("campaign_id", "date");
CREATE INDEX "campaign_daily_stats_tenant_id_date_idx" ON "campaign_daily_stats"("tenant_id", "date");
CREATE INDEX "conversion_events_tenant_id_occurred_at_idx" ON "conversion_events"("tenant_id", "occurred_at" DESC);
CREATE INDEX "conversion_events_tenant_id_platform_status_idx" ON "conversion_events"("tenant_id", "platform", "status");
CREATE INDEX "conversion_events_invoice_id_idx" ON "conversion_events"("invoice_id");
CREATE INDEX "conversion_events_order_id_idx" ON "conversion_events"("order_id");
CREATE INDEX "marketing_budgets_tenant_id_period_type_period_start_idx" ON "marketing_budgets"("tenant_id", "period_type", "period_start");

ALTER TABLE "ad_accounts" ADD CONSTRAINT "ad_accounts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_ad_account_id_fkey" FOREIGN KEY ("ad_account_id") REFERENCES "ad_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_daily_stats" ADD CONSTRAINT "campaign_daily_stats_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_daily_stats" ADD CONSTRAINT "campaign_daily_stats_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "conversion_events" ADD CONSTRAINT "conversion_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "conversion_events" ADD CONSTRAINT "conversion_events_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_budgets" ADD CONSTRAINT "marketing_budgets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
