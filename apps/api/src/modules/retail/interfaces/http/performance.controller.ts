import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { RetailPerformanceService } from '../../application/performance.service';

@ApiTags('Retail')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('retail/performance')
export class PerformanceController {
  constructor(private readonly performance: RetailPerformanceService) {}

  @Get()
  @RequirePermissions('retail.performance.read')
  get(
    @RequestTenantId() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('locationId') locationId?: string,
  ) {
    return this.performance.get(tenantId, from, to, locationId);
  }
}
