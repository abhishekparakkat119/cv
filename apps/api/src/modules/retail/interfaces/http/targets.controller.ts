import { Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';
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
import { TargetsService } from '../../application/targets.service';

class UpsertTargetDto {
  @IsOptional() @IsUUID() locationId?: string;
  @IsOptional() @IsUUID() userId?: string;
  @IsIn(['daily', 'monthly']) periodType!: 'daily' | 'monthly';
  @IsString() periodStart!: string;
  @IsString() targetAmount!: string;
}

@ApiTags('Retail')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('retail/targets')
export class TargetsController {
  constructor(private readonly targets: TargetsService) {}

  @Get()
  @RequirePermissions('retail.target.read')
  list(
    @RequestTenantId() tenantId: string,
    @Query('periodType') periodType?: 'daily' | 'monthly',
  ) {
    return this.targets.list(tenantId, periodType);
  }

  @Put()
  @RequirePermissions('retail.target.write')
  upsert(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: UpsertTargetDto,
  ) {
    return this.targets.upsert({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }
}
