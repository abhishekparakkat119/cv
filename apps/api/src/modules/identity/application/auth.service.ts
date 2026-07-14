import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  roleRequiresMfa,
  type PermissionCode,
  type RoleCode,
} from '@parakkat/domain';
import { normalizeEmail } from '@parakkat/utils';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import { MfaService } from './mfa.service';

export type LoginResult =
  | {
      status: 'ok';
      accessToken: string;
      refreshToken: string;
      user: Record<string, unknown>;
    }
  | {
      status: 'mfa_required';
      mfaToken: string;
    };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly mfa: MfaService,
    private readonly audit: AuditService,
  ) {}

  async login(
    emailRaw: string,
    password: string,
    meta: { ip?: string; userAgent?: string; tenantId?: string },
  ): Promise<LoginResult> {
    const email = normalizeEmail(emailRaw);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash || user.status !== 'ACTIVE' || user.deletedAt) {
      throw new UnauthorizedError('Invalid email or password');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedError('Invalid email or password');

    const bindings = await this.prisma.roleBinding.findMany({
      where: { userId: user.id },
      include: {
        role: {
          include: { permissions: { include: { permission: true } } },
        },
        tenant: true,
      },
    });

    if (!bindings.length) {
      throw new ForbiddenError('User has no tenant memberships');
    }

    const roles = [...new Set(bindings.map((b) => b.role.code))] as RoleCode[];
    const requiresMfa =
      user.mfaEnabled || roles.some((r) => roleRequiresMfa(r));

    if (requiresMfa && user.mfaEnabled) {
      const mfaToken = await this.jwt.signAsync(
        { sub: user.id, purpose: 'mfa' },
        { expiresIn: '5m' },
      );
      return { status: 'mfa_required', mfaToken };
    }

    if (requiresMfa && !user.mfaEnabled) {
      // Privileged role without MFA yet — allow login but flag setup required
    }

    const activeTenantId =
      meta.tenantId && bindings.some((b) => b.tenantId === meta.tenantId)
        ? meta.tenantId
        : bindings[0]!.tenantId;

    const tokens = await this.issueTokens(user.id, activeTenantId, meta);
    await this.audit.record({
      tenantId: activeTenantId,
      actorUserId: user.id,
      action: 'auth.login',
      entityType: 'user',
      entityId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return { status: 'ok', ...tokens };
  }

  async verifyMfa(
    mfaToken: string,
    code: string,
    meta: { ip?: string; userAgent?: string },
  ) {
    let payload: { sub: string; purpose?: string };
    try {
      payload = await this.jwt.verifyAsync(mfaToken);
    } catch {
      throw new UnauthorizedError('Invalid MFA token');
    }
    if (payload.purpose !== 'mfa') {
      throw new UnauthorizedError('Invalid MFA token purpose');
    }
    const valid = await this.mfa.verifyTotp(payload.sub, code);
    if (!valid) throw new UnauthorizedError('Invalid MFA code');

    const bindings = await this.prisma.roleBinding.findMany({
      where: { userId: payload.sub },
    });
    const activeTenantId = bindings[0]?.tenantId ?? null;
    const tokens = await this.issueTokens(payload.sub, activeTenantId, {
      ...meta,
      mfaVerified: true,
    });
    await this.audit.record({
      tenantId: activeTenantId,
      actorUserId: payload.sub,
      action: 'auth.mfa_verified',
      entityType: 'user',
      entityId: payload.sub,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return tokens;
  }

  async refresh(refreshToken: string, meta: { ip?: string; userAgent?: string }) {
    const tokenHash = hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedError('Invalid refresh token');
    }
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    return this.issueTokens(stored.userId, stored.tenantId, meta);
  }

  async logout(refreshToken: string) {
    const tokenHash = hashToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: true };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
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
    if (!user) throw new NotFoundError('User not found');

    const bindings = await this.prisma.roleBinding.findMany({
      where: { userId },
      include: {
        role: true,
        tenant: {
          select: {
            id: true,
            slug: true,
            name: true,
            verticalProfile: true,
            status: true,
          },
        },
        location: { select: { id: true, code: true, name: true } },
      },
    });

    return {
      ...user,
      memberships: bindings.map((b) => ({
        tenant: b.tenant,
        role: b.role.code,
        location: b.location,
      })),
    };
  }

  async switchTenant(userId: string, tenantId: string, meta: { ip?: string; userAgent?: string }) {
    const binding = await this.prisma.roleBinding.findFirst({
      where: { userId, tenantId },
    });
    const userBindings = await this.prisma.roleBinding.findMany({
      where: { userId },
      include: { role: true },
    });
    const isSuperAdmin = userBindings.some((b) => b.role.code === 'super_admin');
    if (!binding && !isSuperAdmin) {
      throw new ForbiddenError('Not a member of tenant');
    }
    const tokens = await this.issueTokens(userId, tenantId, meta);
    await this.audit.record({
      tenantId,
      actorUserId: userId,
      action: 'auth.switch_tenant',
      entityType: 'tenant',
      entityId: tenantId,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return tokens;
  }

  private async issueTokens(
    userId: string,
    activeTenantId: string | null,
    meta: { ip?: string; userAgent?: string; mfaVerified?: boolean },
  ) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const bindings = await this.prisma.roleBinding.findMany({
      where: { userId },
      include: {
        role: {
          include: { permissions: { include: { permission: true } } },
        },
      },
    });

    const scoped = activeTenantId
      ? bindings.filter(
          (b) => b.tenantId === activeTenantId || b.role.code === 'super_admin',
        )
      : bindings;

    const roles = [...new Set(scoped.map((b) => b.role.code))] as RoleCode[];
    const permissions = [
      ...new Set(
        scoped.flatMap((b) =>
          b.role.permissions.map((rp) => rp.permission.code as PermissionCode),
        ),
      ),
    ];
    const tenantIds = [...new Set(bindings.map((b) => b.tenantId))];
    const isSuperAdmin = bindings.some((b) => b.role.code === 'super_admin');

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      name: user.name,
      mfaEnabled: user.mfaEnabled,
      mfaVerified: meta.mfaVerified ?? !user.mfaEnabled,
      activeTenantId,
      tenantIds,
      roles,
      permissions,
      isSuperAdmin,
    });

    const refreshToken = randomBytes(48).toString('hex');
    const days = Number((process.env.JWT_REFRESH_TTL ?? '7d').replace('d', '')) || 7;
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tenantId: activeTenantId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        mfaEnabled: user.mfaEnabled,
        activeTenantId,
        tenantIds,
        roles,
        permissions,
        isSuperAdmin,
      },
    };
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
