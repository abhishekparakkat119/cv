import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../../../shared/decorators/auth.decorators';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { PrismaService } from '../../../../shared/prisma/prisma.service';

@ApiTags('Roles')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('roles')
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('identity.role.read')
  async list() {
    const roles = await this.prisma.role.findMany({
      include: {
        permissions: { include: { permission: true } },
      },
      orderBy: { code: 'asc' },
    });
    return roles.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      permissions: r.permissions.map((p) => p.permission.code),
    }));
  }
}
