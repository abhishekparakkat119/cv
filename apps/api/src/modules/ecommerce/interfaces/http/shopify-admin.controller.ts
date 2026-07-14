import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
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
import { ShopifyConnectService } from '../../application/shopify-connect.service';
import { ShopifySyncService } from '../../application/shopify-sync.service';

class ConnectShopifyDto {
  @IsString() @MinLength(3) shopDomain!: string;
  @IsString() @MinLength(1) accessToken!: string;
  @IsString() @MinLength(1) webhookSecret!: string;
  @IsOptional() @IsIn(['demo', 'live']) mode?: 'demo' | 'live';
}

@ApiTags('Ecommerce')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('ecommerce')
export class ShopifyAdminController {
  constructor(
    private readonly connect: ShopifyConnectService,
    private readonly sync: ShopifySyncService,
  ) {}

  @Get('shopify/status')
  @RequirePermissions('ecommerce.product.read')
  status(@RequestTenantId() tenantId: string) {
    return this.connect.getStatus(tenantId);
  }

  @Post('shopify/connect')
  @RequirePermissions('ecommerce.connect.write')
  connectShop(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: ConnectShopifyDto,
  ) {
    return this.connect.connect({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Post('sync/trigger')
  @RequirePermissions('ecommerce.sync.write')
  trigger(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
  ) {
    return this.sync.trigger(tenantId, user.userId);
  }
}
