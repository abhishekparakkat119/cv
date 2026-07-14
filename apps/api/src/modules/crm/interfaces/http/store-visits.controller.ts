import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { StoreVisitsService } from '../../application/store-visits.service';

class CreateStoreVisitDto {
  @IsUUID() locationId!: string;
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsUUID() salespersonId?: string;
  @IsOptional() @IsString() visitedAt?: string;
  @IsOptional() @IsString() purpose?: string;
  @IsOptional() @IsBoolean() converted?: boolean;
  @IsOptional() @IsString() notes?: string;
}

@ApiTags('CRM')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('crm/store-visits')
export class StoreVisitsController {
  constructor(private readonly visits: StoreVisitsService) {}

  @Get()
  @RequirePermissions('crm.customer.read')
  list(
    @RequestTenantId() tenantId: string,
    @Query('locationId') locationId?: string,
  ) {
    return this.visits.list(tenantId, locationId);
  }

  @Post()
  @RequirePermissions('crm.customer.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateStoreVisitDto,
  ) {
    return this.visits.create({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }
}
