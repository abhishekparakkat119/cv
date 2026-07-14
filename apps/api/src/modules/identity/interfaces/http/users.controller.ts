import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import { ROLE_CODES, type RoleCode } from '@parakkat/domain';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { UsersService } from '../../application/users.service';

class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsString()
  @MinLength(10)
  password!: string;

  @IsIn([...ROLE_CODES])
  roleCode!: RoleCode;

  @IsOptional()
  @IsUUID()
  locationId?: string;
}

class AssignRoleDto {
  @IsUUID()
  userId!: string;

  @IsIn([...ROLE_CODES])
  roleCode!: RoleCode;

  @IsOptional()
  @IsUUID()
  locationId?: string;
}

@ApiTags('Users')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermissions('identity.user.read')
  list(@RequestTenantId() tenantId: string) {
    return this.users.listForTenant(tenantId);
  }

  @Post()
  @RequirePermissions('identity.user.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateUserDto,
  ) {
    return this.users.createUser({
      tenantId,
      email: body.email,
      name: body.name,
      phone: body.phone,
      password: body.password,
      roleCode: body.roleCode,
      locationId: body.locationId,
      actorUserId: user.userId,
    });
  }

  @Post('roles')
  @RequirePermissions('identity.role.write')
  assignRole(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: AssignRoleDto,
  ) {
    return this.users.assignRole({
      tenantId,
      userId: body.userId,
      roleCode: body.roleCode,
      locationId: body.locationId,
      actorUserId: user.userId,
    });
  }
}
