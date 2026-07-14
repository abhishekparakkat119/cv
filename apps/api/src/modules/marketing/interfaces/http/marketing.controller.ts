import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { MarketingConnectService } from '../../application/marketing-connect.service';
import { MarketingService } from '../../application/marketing.service';
import { ConversionService } from '../../application/conversion.service';

class ConnectDto {
  @IsIn(['meta', 'google']) platform!: 'meta' | 'google';
  @IsString() @MinLength(1) accessToken!: string;
  @IsString() @MinLength(1) accountId!: string;
  @IsOptional() @IsIn(['demo', 'live']) mode?: 'demo' | 'live';
  @IsOptional() @IsString() pixelId?: string;
  @IsOptional() @IsString() conversionActionId?: string;
}

class BudgetDto {
  @IsOptional() @IsString() platform?: string;
  @IsIn(['monthly', 'daily']) periodType!: 'monthly' | 'daily';
  @IsString() periodStart!: string;
  @IsString() amount!: string;
  @IsOptional() @IsString() notes?: string;
}

class OfflineConversionDto {
  @IsOptional() @IsString() invoiceId?: string;
  @IsOptional() @IsString() orderId?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsString() value!: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() mobile?: string;
}

@ApiTags('Marketing')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('marketing')
export class MarketingController {
  constructor(
    private readonly connect: MarketingConnectService,
    private readonly marketing: MarketingService,
    private readonly conversionService: ConversionService,
  ) {}

  @Get('status')
  @RequirePermissions('marketing.campaign.read')
  status(@RequestTenantId() tenantId: string) {
    return this.connect.getStatus(tenantId);
  }

  @Post('meta/connect')
  @RequirePermissions('marketing.connect.write')
  connectMeta(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: Omit<ConnectDto, 'platform'>,
  ) {
    return this.connect.connect({
      tenantId,
      actorUserId: user.userId,
      platform: 'meta',
      ...body,
    });
  }

  @Post('google/connect')
  @RequirePermissions('marketing.connect.write')
  connectGoogle(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: Omit<ConnectDto, 'platform'>,
  ) {
    return this.connect.connect({
      tenantId,
      actorUserId: user.userId,
      platform: 'google',
      ...body,
    });
  }

  @Post('sync')
  @RequirePermissions('marketing.campaign.write')
  sync(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
  ) {
    return this.marketing.syncDemo(tenantId, user.userId);
  }

  @Get('campaigns')
  @RequirePermissions('marketing.campaign.read')
  campaigns(@RequestTenantId() tenantId: string) {
    return this.marketing.listCampaigns(tenantId);
  }

  @Get('campaigns/:id/stats')
  @RequirePermissions('marketing.campaign.read')
  campaignStats(
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.marketing.campaignStats(tenantId, id);
  }

  @Get('attribution')
  @RequirePermissions('marketing.attribution.read')
  attribution(
    @RequestTenantId() tenantId: string,
    @Query('model') model?: 'last_click' | 'linear',
  ) {
    return this.marketing.attribution(tenantId, model ?? 'last_click');
  }

  @Get('budgets')
  @RequirePermissions('marketing.budget.read')
  budgets(@RequestTenantId() tenantId: string) {
    return this.marketing.listBudgets(tenantId);
  }

  @Post('budgets')
  @RequirePermissions('marketing.budget.write')
  upsertBudget(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: BudgetDto,
  ) {
    return this.marketing.upsertBudget({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Get('dashboard')
  @RequirePermissions('marketing.attribution.read')
  dashboard(@RequestTenantId() tenantId: string) {
    return this.marketing.budgetRoasDashboard(tenantId);
  }

  @Get('conversions')
  @RequirePermissions('marketing.attribution.read')
  listConversions(@RequestTenantId() tenantId: string) {
    return this.conversionService.list(tenantId);
  }

  @Post('conversions/offline')
  @RequirePermissions('marketing.conversion.write')
  offline(
    @RequestTenantId() tenantId: string,
    @Body() body: OfflineConversionDto,
  ) {
    return this.conversionService.emitOfflinePurchase({
      tenantId,
      customerId: body.customerId,
      invoiceId: body.invoiceId,
      orderId: body.orderId,
      value: BigInt(body.value),
      occurredAt: new Date(),
      email: body.email,
      mobile: body.mobile,
    });
  }
}
