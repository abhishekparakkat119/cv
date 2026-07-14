import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { LedgerService } from './application/ledger.service';
import { FinanceService } from './application/finance.service';
import { FinanceController } from './interfaces/http/finance.controller';

@Module({
  imports: [AuditModule],
  controllers: [FinanceController],
  providers: [LedgerService, FinanceService],
  exports: [LedgerService, FinanceService],
})
export class FinanceModule {}
