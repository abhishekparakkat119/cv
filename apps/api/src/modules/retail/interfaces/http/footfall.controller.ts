import { Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { FootfallService } from '../../application/footfall.service';

class UpsertFootfallDto {
  @IsUUID() locationId!: string;
  @IsString() date!: string;
  @Type(() => Number) @IsInt() @Min(0) count!: number;
  @IsOptional() @IsString() source?: string;
}

@ApiTags('Retail')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('retail/footfall')
export class FootfallController {
  constructor(private readonly footfall: FootfallService) {}

  @Get()
  @RequirePermissions('retail.walkin.read')
  list(
    @RequestTenantId() tenantId: string,
    @Query('locationId') locationId?: string,
  ) {
    return this.footfall.list(tenantId, locationId);
  }

  @Put()
  @RequirePermissions('retail.footfall.write')
  upsert(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: UpsertFootfallDto,
  ) {
    return this.footfall.upsert({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }
}
