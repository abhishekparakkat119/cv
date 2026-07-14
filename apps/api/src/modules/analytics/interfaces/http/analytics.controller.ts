import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { AnalyticsService } from '../../application/analytics.service';

class ExportDto {
  @IsIn(['pdf', 'xlsx'])
  format!: 'pdf' | 'xlsx';

  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
  @IsOptional() @IsUUID() locationId?: string;
}

@ApiTags('Analytics')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('executive-summary')
  @RequirePermissions('analytics.read')
  executiveSummary(
    @RequestTenantId() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('locationId') locationId?: string,
  ) {
    return this.analytics.executiveSummary(tenantId, from, to, locationId);
  }

  @Get('kpis')
  @RequirePermissions('analytics.read')
  async kpis(
    @RequestTenantId() tenantId: string,
    @Query('metrics') metrics?: string,
    @Query('grain') grain?: 'day' | 'week' | 'month',
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('locationId') locationId?: string,
  ) {
    const metricList = (metrics ?? 'revenue,roas,footfall')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    const toDate = to ? new Date(to) : new Date();
    const fromDate = from
      ? new Date(from)
      : new Date(toDate.getTime() - 13 * 24 * 60 * 60 * 1000);
    return this.analytics.kpiSeries(tenantId, {
      metrics: metricList,
      grain: grain ?? 'day',
      from: fromDate,
      to: toDate,
      locationId,
    });
  }

  @Get('stores/ranking')
  @RequirePermissions('analytics.read')
  async storesRanking(
    @RequestTenantId() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const summary = await this.analytics.executiveSummary(tenantId, from, to);
    return summary.rankings.stores;
  }

  @Get('salespeople/ranking')
  @RequirePermissions('analytics.read')
  async salespeopleRanking(
    @RequestTenantId() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const summary = await this.analytics.executiveSummary(tenantId, from, to);
    return summary.rankings.salespeople;
  }

  @Get('compare')
  @RequirePermissions('analytics.read')
  compare(
    @RequestTenantId() tenantId: string,
    @Query('dimension') dimension?: 'store' | 'product' | 'campaign',
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analytics.compare(tenantId, dimension ?? 'store', from, to);
  }

  @Post('exports')
  @RequirePermissions('analytics.export')
  export(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: ExportDto,
  ) {
    return this.analytics.createExport(
      tenantId,
      user.userId,
      body.format,
      body.from,
      body.to,
      body.locationId,
    );
  }

  @Post('rollup')
  @RequirePermissions('analytics.read')
  rollup(@RequestTenantId() tenantId: string) {
    return this.analytics.rollupDaily(tenantId);
  }
}
