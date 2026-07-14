import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { FinanceModule } from '../finance/finance.module';
import { AutomationModule } from '../automation/automation.module';
import { ShopifyConnectService } from './application/shopify-connect.service';
import { ShopifySyncService } from './application/shopify-sync.service';
import { EcommerceCatalogService } from './application/catalog.service';
import { ShopifyAdminController } from './interfaces/http/shopify-admin.controller';
import { ShopifyWebhooksController } from './interfaces/http/shopify-webhooks.controller';
import { EcommerceCatalogController } from './interfaces/http/catalog.controller';

@Module({
  imports: [AuditModule, FinanceModule, AutomationModule],
  controllers: [
    ShopifyAdminController,
    ShopifyWebhooksController,
    EcommerceCatalogController,
  ],
  providers: [ShopifyConnectService, ShopifySyncService, EcommerceCatalogService],
  exports: [ShopifySyncService, EcommerceCatalogService],
})
export class EcommerceModule {}
