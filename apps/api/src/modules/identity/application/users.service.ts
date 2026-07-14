import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  type RoleCode,
} from '@parakkat/domain';
import { normalizeEmail, normalizePhone } from '@parakkat/utils';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listForTenant(tenantId: string) {
    const bindings = await this.prisma.roleBinding.findMany({
      where: { tenantId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            status: true,
            mfaEnabled: true,
            createdAt: true,
          },
        },
        role: true,
        location: { select: { id: true, code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const byUser = new Map<string, {
      user: (typeof bindings)[number]['user'];
      roles: { code: string; location: unknown }[];
    }>();

    for (const b of bindings) {
      const entry = byUser.get(b.userId) ?? { user: b.user, roles: [] };
      entry.roles.push({ code: b.role.code, location: b.location });
      byUser.set(b.userId, entry);
    }
    return [...byUser.values()];
  }

  async createUser(input: {
    tenantId: string;
    email: string;
    name: string;
    phone?: string;
    password: string;
    roleCode: RoleCode;
    locationId?: string;
    actorUserId: string;
  }) {
    if (input.password.length < 10) {
      throw new ValidationError('Password must be at least 10 characters');
    }
    const email = normalizeEmail(input.email);
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictError('Email already registered');

    const role = await this.prisma.role.findUnique({ where: { code: input.roleCode } });
    if (!role) throw new NotFoundError('Role not found');

    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await this.prisma.user.create({
      data: {
        email,
        name: input.name,
        phone: input.phone ? normalizePhone(input.phone) : null,
        status: 'ACTIVE',
        passwordHash,
        roleBindings: {
          create: {
            tenantId: input.tenantId,
            roleId: role.id,
            locationId: input.locationId,
          },
        },
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        status: true,
        mfaEnabled: true,
        createdAt: true,
      },
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'identity.user.created',
      entityType: 'user',
      entityId: user.id,
      after: user,
    });

    return user;
  }

  async assignRole(input: {
    tenantId: string;
    userId: string;
    roleCode: RoleCode;
    locationId?: string | null;
    actorUserId: string;
  }) {
    const role = await this.prisma.role.findUnique({ where: { code: input.roleCode } });
    if (!role) throw new NotFoundError('Role not found');
    const user = await this.prisma.user.findUnique({ where: { id: input.userId } });
    if (!user || user.deletedAt) throw new NotFoundError('User not found');

    const existing = await this.prisma.roleBinding.findFirst({
      where: {
        userId: input.userId,
        tenantId: input.tenantId,
        roleId: role.id,
        locationId: input.locationId ?? null,
      },
    });
    if (existing) return existing;

    const binding = await this.prisma.roleBinding.create({
      data: {
        userId: input.userId,
        tenantId: input.tenantId,
        roleId: role.id,
        locationId: input.locationId ?? null,
      },
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'identity.role.assigned',
      entityType: 'role_binding',
      entityId: binding.id,
      after: { userId: input.userId, role: input.roleCode, locationId: input.locationId },
    });

    return binding;
  }
}
