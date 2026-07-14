import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { MarketingConnectService } from './application/marketing-connect.service';
import { MarketingService } from './application/marketing.service';
import { ConversionService } from './application/conversion.service';
import { MarketingController } from './interfaces/http/marketing.controller';

@Module({
  imports: [AuditModule],
  controllers: [MarketingController],
  providers: [MarketingConnectService, MarketingService, ConversionService],
  exports: [ConversionService, MarketingService],
})
export class MarketingModule {}
