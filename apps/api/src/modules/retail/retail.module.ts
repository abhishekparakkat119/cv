import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { FinanceModule } from '../finance/finance.module';
import { AutomationModule } from '../automation/automation.module';
import { MarketingModule } from '../marketing/marketing.module';
import { WalkInsService } from './application/walk-ins.service';
import { InvoicesService } from './application/invoices.service';
import { FootfallService } from './application/footfall.service';
import { TargetsService } from './application/targets.service';
import { RetailPerformanceService } from './application/performance.service';
import { WalkInsController } from './interfaces/http/walk-ins.controller';
import { InvoicesController } from './interfaces/http/invoices.controller';
import { FootfallController } from './interfaces/http/footfall.controller';
import { TargetsController } from './interfaces/http/targets.controller';
import { PerformanceController } from './interfaces/http/performance.controller';

@Module({
  imports: [AuditModule, FinanceModule, AutomationModule, MarketingModule],
  controllers: [
    WalkInsController,
    InvoicesController,
    FootfallController,
    TargetsController,
    PerformanceController,
  ],
  providers: [
    WalkInsService,
    InvoicesService,
    FootfallService,
    TargetsService,
    RetailPerformanceService,
  ],
  exports: [InvoicesService, RetailPerformanceService],
})
export class RetailModule {}
