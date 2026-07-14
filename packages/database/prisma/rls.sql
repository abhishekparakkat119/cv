-- Row Level Security policies for Parakkat OS (Phase 1)
-- ENABLE without FORCE so the migration/owner role can operate locally.
-- Production should connect as a non-owner role (or FORCE + always set app.is_super_admin / app.tenant_id).

CREATE OR REPLACE FUNCTION app_current_tenant_id() RETURNS uuid AS $$
DECLARE
  raw text;
BEGIN
  raw := current_setting('app.tenant_id', true);
  IF raw IS NULL OR raw = '' THEN
    RETURN NULL;
  END IF;
  RETURN raw::uuid;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION app_is_super_admin() RETURNS boolean AS $$
BEGIN
  RETURN COALESCE(current_setting('app.is_super_admin', true), 'false') = 'true';
END;
$$ LANGUAGE plpgsql STABLE;

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS locations_tenant_isolation ON locations;
CREATE POLICY locations_tenant_isolation ON locations
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE role_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_bindings NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS role_bindings_tenant_isolation ON role_bindings;
CREATE POLICY role_bindings_tenant_isolation ON role_bindings
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS audit_logs_tenant_isolation ON audit_logs;
CREATE POLICY audit_logs_tenant_isolation ON audit_logs
  USING (app_is_super_admin() OR tenant_id IS NULL OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id IS NULL OR tenant_id = app_current_tenant_id());

ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS api_keys_tenant_isolation ON api_keys;
CREATE POLICY api_keys_tenant_isolation ON api_keys
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE integration_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_credentials NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS integration_credentials_tenant_isolation ON integration_credentials;
CREATE POLICY integration_credentials_tenant_isolation ON integration_credentials
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

-- CRM (Phase 2)
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS customers_tenant_isolation ON customers;
CREATE POLICY customers_tenant_isolation ON customers
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leads_tenant_isolation ON leads;
CREATE POLICY leads_tenant_isolation ON leads
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tasks_tenant_isolation ON tasks;
CREATE POLICY tasks_tenant_isolation ON tasks
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS appointments_tenant_isolation ON appointments;
CREATE POLICY appointments_tenant_isolation ON appointments
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE communications ENABLE ROW LEVEL SECURITY;
ALTER TABLE communications NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS communications_tenant_isolation ON communications;
CREATE POLICY communications_tenant_isolation ON communications
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlist_items NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS wishlist_items_tenant_isolation ON wishlist_items;
CREATE POLICY wishlist_items_tenant_isolation ON wishlist_items
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE store_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_visits NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS store_visits_tenant_isolation ON store_visits;
CREATE POLICY store_visits_tenant_isolation ON store_visits
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

-- Analytics (Phase 3)
ALTER TABLE kpi_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpi_snapshots NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS kpi_snapshots_tenant_isolation ON kpi_snapshots;
CREATE POLICY kpi_snapshots_tenant_isolation ON kpi_snapshots
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE ai_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_recommendations NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_recommendations_tenant_isolation ON ai_recommendations;
CREATE POLICY ai_recommendations_tenant_isolation ON ai_recommendations
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE export_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE export_jobs NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS export_jobs_tenant_isolation ON export_jobs;
CREATE POLICY export_jobs_tenant_isolation ON export_jobs
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

-- Offline Retail (Phase 4)
ALTER TABLE walk_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE walk_ins NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS walk_ins_tenant_isolation ON walk_ins;
CREATE POLICY walk_ins_tenant_isolation ON walk_ins
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE retail_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE retail_invoices NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS retail_invoices_tenant_isolation ON retail_invoices;
CREATE POLICY retail_invoices_tenant_isolation ON retail_invoices
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE retail_invoice_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE retail_invoice_lines NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS retail_invoice_lines_tenant_isolation ON retail_invoice_lines;
CREATE POLICY retail_invoice_lines_tenant_isolation ON retail_invoice_lines
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE footfall_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE footfall_snapshots NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS footfall_snapshots_tenant_isolation ON footfall_snapshots;
CREATE POLICY footfall_snapshots_tenant_isolation ON footfall_snapshots
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE sales_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_targets NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sales_targets_tenant_isolation ON sales_targets;
CREATE POLICY sales_targets_tenant_isolation ON sales_targets
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouses NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS warehouses_tenant_isolation ON warehouses;
CREATE POLICY warehouses_tenant_isolation ON warehouses
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE stock_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_items NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS stock_items_tenant_isolation ON stock_items;
CREATE POLICY stock_items_tenant_isolation ON stock_items
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS stock_movements_tenant_isolation ON stock_movements;
CREATE POLICY stock_movements_tenant_isolation ON stock_movements
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

-- Ecommerce (Phase 5)
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE products NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS products_tenant_isolation ON products;
CREATE POLICY products_tenant_isolation ON products
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS product_variants_tenant_isolation ON product_variants;
CREATE POLICY product_variants_tenant_isolation ON product_variants
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE collections NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS collections_tenant_isolation ON collections;
CREATE POLICY collections_tenant_isolation ON collections
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE collection_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_products NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS collection_products_tenant_isolation ON collection_products;
CREATE POLICY collection_products_tenant_isolation ON collection_products
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE ecommerce_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecommerce_orders NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ecommerce_orders_tenant_isolation ON ecommerce_orders;
CREATE POLICY ecommerce_orders_tenant_isolation ON ecommerce_orders
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE ecommerce_order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecommerce_order_lines NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ecommerce_order_lines_tenant_isolation ON ecommerce_order_lines;
CREATE POLICY ecommerce_order_lines_tenant_isolation ON ecommerce_order_lines
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE abandoned_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE abandoned_carts NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS abandoned_carts_tenant_isolation ON abandoned_carts;
CREATE POLICY abandoned_carts_tenant_isolation ON abandoned_carts
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS coupons_tenant_isolation ON coupons;
CREATE POLICY coupons_tenant_isolation ON coupons
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE shopify_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE shopify_webhook_events NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS shopify_webhook_events_tenant_isolation ON shopify_webhook_events;
CREATE POLICY shopify_webhook_events_tenant_isolation ON shopify_webhook_events
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

-- Inventory + Finance (Phase 6)
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendors NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS vendors_tenant_isolation ON vendors;
CREATE POLICY vendors_tenant_isolation ON vendors
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS purchase_orders_tenant_isolation ON purchase_orders;
CREATE POLICY purchase_orders_tenant_isolation ON purchase_orders
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE purchase_order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_order_lines NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS purchase_order_lines_tenant_isolation ON purchase_order_lines;
CREATE POLICY purchase_order_lines_tenant_isolation ON purchase_order_lines
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entries NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ledger_entries_tenant_isolation ON ledger_entries;
CREATE POLICY ledger_entries_tenant_isolation ON ledger_entries
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS expenses_tenant_isolation ON expenses;
CREATE POLICY expenses_tenant_isolation ON expenses
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

-- Notifications + Automation (Phase 7)
ALTER TABLE workflow_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_definitions NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS workflow_definitions_tenant_isolation ON workflow_definitions;
CREATE POLICY workflow_definitions_tenant_isolation ON workflow_definitions
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE workflow_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_runs NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS workflow_runs_tenant_isolation ON workflow_runs;
CREATE POLICY workflow_runs_tenant_isolation ON workflow_runs
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_templates NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notification_templates_tenant_isolation ON notification_templates;
CREATE POLICY notification_templates_tenant_isolation ON notification_templates
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE notification_dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_dispatches NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notification_dispatches_tenant_isolation ON notification_dispatches;
CREATE POLICY notification_dispatches_tenant_isolation ON notification_dispatches
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

-- Marketing (Phase 8)
ALTER TABLE ad_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_accounts NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ad_accounts_tenant_isolation ON ad_accounts;
CREATE POLICY ad_accounts_tenant_isolation ON ad_accounts
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS campaigns_tenant_isolation ON campaigns;
CREATE POLICY campaigns_tenant_isolation ON campaigns
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE campaign_daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_daily_stats NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS campaign_daily_stats_tenant_isolation ON campaign_daily_stats;
CREATE POLICY campaign_daily_stats_tenant_isolation ON campaign_daily_stats
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE conversion_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversion_events NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS conversion_events_tenant_isolation ON conversion_events;
CREATE POLICY conversion_events_tenant_isolation ON conversion_events
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE marketing_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_budgets NO FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS marketing_budgets_tenant_isolation ON marketing_budgets;
CREATE POLICY marketing_budgets_tenant_isolation ON marketing_budgets
  USING (app_is_super_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_super_admin() OR tenant_id = app_current_tenant_id());
