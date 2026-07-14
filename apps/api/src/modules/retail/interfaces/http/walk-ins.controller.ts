import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { WalkInsService } from '../../application/walk-ins.service';

class CreateWalkInDto {
  @IsUUID() locationId!: string;
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsUUID() salespersonId?: string;
  @IsOptional() @IsString() arrivedAt?: string;
  @IsOptional() @IsString() purpose?: string;
  @IsOptional() @IsString() notes?: string;
}

@ApiTags('Retail')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('retail/walk-ins')
export class WalkInsController {
  constructor(private readonly walkIns: WalkInsService) {}

  @Get()
  @RequirePermissions('retail.walkin.read')
  list(
    @RequestTenantId() tenantId: string,
    @Query('locationId') locationId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.walkIns.list(tenantId, { locationId, from, to });
  }

  @Post()
  @RequirePermissions('retail.walkin.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateWalkInDto,
  ) {
    return this.walkIns.create({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }
}
