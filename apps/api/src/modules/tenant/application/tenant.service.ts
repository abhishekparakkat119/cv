import { Injectable } from '@nestjs/common';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  VERTICAL_PROFILES,
  type VerticalProfile,
} from '@parakkat/domain';
import { slugify } from '@parakkat/utils';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class TenantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listForUser(userId: string, isSuperAdmin: boolean) {
    if (isSuperAdmin) {
      return this.prisma.tenant.findMany({
        where: { deletedAt: null },
        orderBy: { name: 'asc' },
      });
    }
    const bindings = await this.prisma.roleBinding.findMany({
      where: { userId },
      select: { tenantId: true },
    });
    const ids = [...new Set(bindings.map((b) => b.tenantId))];
    return this.prisma.tenant.findMany({
      where: { id: { in: ids }, deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  async create(input: {
    name: string;
    slug?: string;
    verticalProfile: VerticalProfile;
    actorUserId: string;
  }) {
    if (!VERTICAL_PROFILES.includes(input.verticalProfile)) {
      throw new ValidationError('Invalid vertical profile');
    }
    const slug = input.slug ? slugify(input.slug) : slugify(input.name);
    const existing = await this.prisma.tenant.findUnique({ where: { slug } });
    if (existing) throw new ConflictError('Tenant slug already exists');

    const tenant = await this.prisma.tenant.create({
      data: {
        name: input.name,
        slug,
        verticalProfile: input.verticalProfile,
      },
    });

    await this.audit.record({
      tenantId: tenant.id,
      actorUserId: input.actorUserId,
      action: 'tenant.created',
      entityType: 'tenant',
      entityId: tenant.id,
      after: tenant,
    });

    return tenant;
  }

  async update(
    tenantId: string,
    input: { name?: string; status?: 'ACTIVE' | 'SUSPENDED'; actorUserId: string },
  ) {
    const before = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!before || before.deletedAt) throw new NotFoundError('Tenant not found');

    const tenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        name: input.name,
        status: input.status,
      },
    });

    await this.audit.record({
      tenantId,
      actorUserId: input.actorUserId,
      action: 'tenant.updated',
      entityType: 'tenant',
      entityId: tenantId,
      before,
      after: tenant,
    });

    return tenant;
  }

  async listLocations(tenantId: string) {
    return this.prisma.location.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  async createLocation(input: {
    tenantId: string;
    code: string;
    name: string;
    type: 'store' | 'resort' | 'warehouse' | 'office';
    address?: Record<string, unknown>;
    actorUserId: string;
  }) {
    const existing = await this.prisma.location.findUnique({
      where: { tenantId_code: { tenantId: input.tenantId, code: input.code } },
    });
    if (existing) throw new ConflictError('Location code already exists');

    const location = await this.prisma.location.create({
      data: {
        tenantId: input.tenantId,
        code: input.code.toUpperCase(),
        name: input.name,
        type: input.type,
        address: input.address as Prisma.InputJsonValue | undefined,
      },
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'tenant.location.created',
      entityType: 'location',
      entityId: location.id,
      after: location,
    });

    return location;
  }
}
