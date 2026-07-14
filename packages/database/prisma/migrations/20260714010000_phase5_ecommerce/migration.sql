-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "external_id" TEXT,
    "title" TEXT NOT NULL,
    "handle" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "vendor" TEXT,
    "product_type" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "images" JSONB,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "product_variants" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "external_id" TEXT,
    "sku" TEXT,
    "barcode" TEXT,
    "title" TEXT,
    "price" BIGINT NOT NULL,
    "compare_at_price" BIGINT,
    "cost" BIGINT,
    "weight_grams" INTEGER,
    "inventory_qty" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "collections" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "external_id" TEXT,
    "title" TEXT NOT NULL,
    "handle" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "collection_products" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "collection_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "collection_products_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ecommerce_orders" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "external_id" TEXT,
    "order_number" TEXT,
    "customer_id" UUID,
    "email" TEXT,
    "mobile" TEXT,
    "financial_status" TEXT,
    "fulfillment_status" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "subtotal" BIGINT NOT NULL,
    "discount_total" BIGINT NOT NULL DEFAULT 0,
    "tax_total" BIGINT NOT NULL DEFAULT 0,
    "shipping_total" BIGINT NOT NULL DEFAULT 0,
    "grand_total" BIGINT NOT NULL,
    "placed_at" TIMESTAMP(3),
    "raw" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ecommerce_orders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ecommerce_order_lines" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "product_id" UUID,
    "sku" TEXT,
    "title" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "unit_price" BIGINT NOT NULL,
    "line_total" BIGINT NOT NULL,

    CONSTRAINT "ecommerce_order_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "abandoned_carts" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "external_id" TEXT,
    "customer_id" UUID,
    "email" TEXT,
    "mobile" TEXT,
    "cart_total" BIGINT NOT NULL,
    "item_count" INTEGER NOT NULL DEFAULT 0,
    "recovered_at" TIMESTAMP(3),
    "abandoned_at" TIMESTAMP(3) NOT NULL,
    "raw" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "abandoned_carts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "coupons" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "external_id" TEXT,
    "code" TEXT NOT NULL,
    "title" TEXT,
    "discount_type" TEXT NOT NULL,
    "value" BIGINT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "usage_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coupons_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "shopify_webhook_events" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "topic" TEXT NOT NULL,
    "shop_domain" TEXT NOT NULL,
    "external_id" TEXT,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'processed',
    "processed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shopify_webhook_events_pkey" PRIMARY KEY ("id")
);

-- Indexes / uniques
CREATE UNIQUE INDEX "products_tenant_id_external_id_key" ON "products"("tenant_id", "external_id");
CREATE INDEX "products_tenant_id_status_idx" ON "products"("tenant_id", "status");
CREATE INDEX "products_tenant_id_title_idx" ON "products"("tenant_id", "title");

CREATE UNIQUE INDEX "product_variants_tenant_id_external_id_key" ON "product_variants"("tenant_id", "external_id");
CREATE INDEX "product_variants_tenant_id_sku_idx" ON "product_variants"("tenant_id", "sku");
CREATE INDEX "product_variants_product_id_idx" ON "product_variants"("product_id");

CREATE UNIQUE INDEX "collections_tenant_id_external_id_key" ON "collections"("tenant_id", "external_id");
CREATE INDEX "collections_tenant_id_handle_idx" ON "collections"("tenant_id", "handle");

CREATE UNIQUE INDEX "collection_products_collection_id_product_id_key" ON "collection_products"("collection_id", "product_id");
CREATE INDEX "collection_products_tenant_id_idx" ON "collection_products"("tenant_id");

CREATE UNIQUE INDEX "ecommerce_orders_tenant_id_external_id_key" ON "ecommerce_orders"("tenant_id", "external_id");
CREATE INDEX "ecommerce_orders_tenant_id_placed_at_idx" ON "ecommerce_orders"("tenant_id", "placed_at" DESC);
CREATE INDEX "ecommerce_orders_tenant_id_customer_id_idx" ON "ecommerce_orders"("tenant_id", "customer_id");

CREATE INDEX "ecommerce_order_lines_order_id_idx" ON "ecommerce_order_lines"("order_id");
CREATE INDEX "ecommerce_order_lines_tenant_id_product_id_idx" ON "ecommerce_order_lines"("tenant_id", "product_id");

CREATE UNIQUE INDEX "abandoned_carts_tenant_id_external_id_key" ON "abandoned_carts"("tenant_id", "external_id");
CREATE INDEX "abandoned_carts_tenant_id_abandoned_at_idx" ON "abandoned_carts"("tenant_id", "abandoned_at" DESC);

CREATE UNIQUE INDEX "coupons_tenant_id_code_key" ON "coupons"("tenant_id", "code");
CREATE UNIQUE INDEX "coupons_tenant_id_external_id_key" ON "coupons"("tenant_id", "external_id");
CREATE INDEX "coupons_tenant_id_status_idx" ON "coupons"("tenant_id", "status");

CREATE INDEX "shopify_webhook_events_tenant_id_created_at_idx" ON "shopify_webhook_events"("tenant_id", "created_at" DESC);
CREATE INDEX "shopify_webhook_events_tenant_id_topic_external_id_idx" ON "shopify_webhook_events"("tenant_id", "topic", "external_id");

-- FKs
ALTER TABLE "products" ADD CONSTRAINT "products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "collections" ADD CONSTRAINT "collections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "collection_products" ADD CONSTRAINT "collection_products_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "collection_products" ADD CONSTRAINT "collection_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ecommerce_orders" ADD CONSTRAINT "ecommerce_orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ecommerce_orders" ADD CONSTRAINT "ecommerce_orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ecommerce_order_lines" ADD CONSTRAINT "ecommerce_order_lines_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "ecommerce_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ecommerce_order_lines" ADD CONSTRAINT "ecommerce_order_lines_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "abandoned_carts" ADD CONSTRAINT "abandoned_carts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "abandoned_carts" ADD CONSTRAINT "abandoned_carts_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "coupons" ADD CONSTRAINT "coupons_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shopify_webhook_events" ADD CONSTRAINT "shopify_webhook_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
