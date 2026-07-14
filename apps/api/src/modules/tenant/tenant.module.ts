import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { TenantService } from './application/tenant.service';
import { TenantsController } from './interfaces/http/tenants.controller';
import { LocationsController } from './interfaces/http/locations.controller';

@Module({
  imports: [AuditModule],
  controllers: [TenantsController, LocationsController],
  providers: [TenantService],
  exports: [TenantService],
})
export class TenantModule {}
