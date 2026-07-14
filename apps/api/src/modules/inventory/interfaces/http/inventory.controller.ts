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
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { InventoryService } from '../../application/inventory.service';

class MovementDto {
  @IsUUID() warehouseId!: string;
  @IsString() @MinLength(1) sku!: string;
  @IsOptional() @IsString() title?: string;
  @Type(() => Number) @IsInt() qtyDelta!: number;
  @IsString() reason!: string;
  @IsOptional() @IsString() unitCost?: string;
}

class VendorDto {
  @IsString() @MinLength(1) name!: string;
  @IsOptional() contact?: Record<string, unknown>;
  @IsOptional() @IsString() notes?: string;
}

class PoLineDto {
  @IsString() @MinLength(1) sku!: string;
  @IsOptional() @IsString() title?: string;
  @Type(() => Number) @IsInt() @Min(1) qtyOrdered!: number;
  @IsString() unitCost!: string;
}

class CreatePoDto {
  @IsUUID() vendorId!: string;
  @IsUUID() warehouseId!: string;
  @IsOptional() @IsString() expectedAt?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PoLineDto)
  lines!: PoLineDto[];
}

@ApiTags('Inventory')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('warehouses')
  @RequirePermissions('inventory.stock.read')
  warehouses(@RequestTenantId() tenantId: string) {
    return this.inventory.listWarehouses(tenantId);
  }

  @Get('stock')
  @RequirePermissions('inventory.stock.read')
  stock(
    @RequestTenantId() tenantId: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return this.inventory.listStock(tenantId, warehouseId);
  }

  @Get('movements')
  @RequirePermissions('inventory.stock.read')
  movements(
    @RequestTenantId() tenantId: string,
    @Query('sku') sku?: string,
  ) {
    return this.inventory.listMovements(tenantId, sku);
  }

  @Post('movements')
  @RequirePermissions('inventory.stock.write')
  postMovement(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: MovementDto,
  ) {
    return this.inventory.postMovement({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Get('vendors')
  @RequirePermissions('inventory.vendor.read')
  vendors(@RequestTenantId() tenantId: string) {
    return this.inventory.listVendors(tenantId);
  }

  @Post('vendors')
  @RequirePermissions('inventory.vendor.write')
  createVendor(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: VendorDto,
  ) {
    return this.inventory.createVendor({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Get('purchase-orders')
  @RequirePermissions('inventory.po.read')
  pos(@RequestTenantId() tenantId: string) {
    return this.inventory.listPurchaseOrders(tenantId);
  }

  @Post('purchase-orders')
  @RequirePermissions('inventory.po.write')
  createPo(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreatePoDto,
  ) {
    return this.inventory.createPurchaseOrder({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Post('purchase-orders/:id/receive')
  @RequirePermissions('inventory.po.write')
  receive(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.inventory.receivePurchaseOrder({
      tenantId,
      actorUserId: user.userId,
      purchaseOrderId: id,
    });
  }

  @Get('reorder-suggestions')
  @RequirePermissions('inventory.stock.read')
  reorder(@RequestTenantId() tenantId: string) {
    return this.inventory.reorderSuggestions(tenantId);
  }

  @Get('ageing')
  @RequirePermissions('inventory.stock.read')
  ageing(@RequestTenantId() tenantId: string) {
    return this.inventory.ageing(tenantId);
  }

  @Get('forecast')
  @RequirePermissions('inventory.stock.read')
  forecast(@RequestTenantId() tenantId: string) {
    return this.inventory.forecast(tenantId);
  }
}
