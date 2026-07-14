import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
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
import { EcommerceCatalogService } from '../../application/catalog.service';

class CreateCouponDto {
  @IsString() @MinLength(2) code!: string;
  @IsOptional() @IsString() title?: string;
  @IsIn(['percentage', 'fixed_amount']) discountType!:
    | 'percentage'
    | 'fixed_amount';
  @IsString() value!: string;
}

@ApiTags('Ecommerce')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('ecommerce')
export class EcommerceCatalogController {
  constructor(private readonly catalog: EcommerceCatalogService) {}

  @Get('products')
  @RequirePermissions('ecommerce.product.read')
  products(@RequestTenantId() tenantId: string) {
    return this.catalog.listProducts(tenantId);
  }

  @Get('products/:id')
  @RequirePermissions('ecommerce.product.read')
  product(@RequestTenantId() tenantId: string, @Param('id') id: string) {
    return this.catalog.getProduct(tenantId, id);
  }

  @Get('collections')
  @RequirePermissions('ecommerce.product.read')
  collections(@RequestTenantId() tenantId: string) {
    return this.catalog.listCollections(tenantId);
  }

  @Get('orders')
  @RequirePermissions('ecommerce.order.read')
  orders(@RequestTenantId() tenantId: string) {
    return this.catalog.listOrders(tenantId);
  }

  @Get('abandoned-carts')
  @RequirePermissions('ecommerce.cart.read')
  carts(@RequestTenantId() tenantId: string) {
    return this.catalog.listAbandonedCarts(tenantId);
  }

  @Get('coupons')
  @RequirePermissions('ecommerce.coupon.read')
  coupons(@RequestTenantId() tenantId: string) {
    return this.catalog.listCoupons(tenantId);
  }

  @Post('coupons')
  @RequirePermissions('ecommerce.coupon.write')
  createCoupon(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateCouponDto,
  ) {
    return this.catalog.createCoupon({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Get('analytics')
  @RequirePermissions('ecommerce.analytics.read')
  analytics(@RequestTenantId() tenantId: string) {
    return this.catalog.analytics(tenantId);
  }
}
