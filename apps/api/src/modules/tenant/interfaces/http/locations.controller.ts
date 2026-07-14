import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional, IsString, MinLength } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { TenantService } from '../../application/tenant.service';

class CreateLocationDto {
  @IsString()
  @MinLength(2)
  code!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsIn(['store', 'resort', 'warehouse', 'office'])
  type!: 'store' | 'resort' | 'warehouse' | 'office';

  @IsOptional()
  @IsObject()
  address?: Record<string, unknown>;
}

@ApiTags('Locations')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('locations')
export class LocationsController {
  constructor(private readonly tenants: TenantService) {}

  @Get()
  @RequirePermissions('tenant.location.read')
  list(@RequestTenantId() tenantId: string) {
    return this.tenants.listLocations(tenantId);
  }

  @Post()
  @RequirePermissions('tenant.location.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateLocationDto,
  ) {
    return this.tenants.createLocation({
      tenantId,
      code: body.code,
      name: body.name,
      type: body.type,
      address: body.address,
      actorUserId: user.userId,
    });
  }
}
