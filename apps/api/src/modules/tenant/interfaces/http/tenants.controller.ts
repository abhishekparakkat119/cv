import { ForbiddenError } from '@parakkat/domain';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { TenantService } from '../../application/tenant.service';
import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { VERTICAL_PROFILES, type VerticalProfile } from '@parakkat/domain';

class CreateTenantDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  slug?: string;

  @IsIn([...VERTICAL_PROFILES])
  verticalProfile!: VerticalProfile;
}

class UpdateTenantDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'SUSPENDED'])
  status?: 'ACTIVE' | 'SUSPENDED';
}

@ApiTags('Tenants')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantService) {}

  @Get()
  @RequirePermissions('tenant.read')
  list(@CurrentUser() user: AuthUser) {
    return this.tenants.listForUser(user.userId, user.isSuperAdmin);
  }

  @Post()
  @RequirePermissions('tenant.write')
  create(@CurrentUser() user: AuthUser, @Body() body: CreateTenantDto) {
    if (!user.isSuperAdmin) {
      throw new ForbiddenError('Only super_admin can create tenants');
    }
    return this.tenants.create({
      name: body.name,
      slug: body.slug,
      verticalProfile: body.verticalProfile,
      actorUserId: user.userId,
    });
  }

  @Patch(':id')
  @RequirePermissions('tenant.write')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateTenantDto,
  ) {
    return this.tenants.update(id, {
      name: body.name,
      status: body.status,
      actorUserId: user.userId,
    });
  }
}
