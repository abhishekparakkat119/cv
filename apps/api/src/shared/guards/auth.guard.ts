import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY, type AuthUser } from '../decorators/auth.decorators';
import type { PermissionCode, RoleCode } from '@parakkat/domain';

type AccessTokenPayload = {
  sub: string;
  email: string;
  name: string;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  activeTenantId: string | null;
  tenantIds: string[];
  roles: RoleCode[];
  permissions: PermissionCode[];
  isSuperAdmin: boolean;
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: AuthUser;
    }>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }
    const token = header.slice('Bearer '.length);
    try {
      const payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
      request.user = {
        userId: payload.sub,
        email: payload.email,
        name: payload.name,
        mfaEnabled: payload.mfaEnabled,
        mfaVerified: payload.mfaVerified,
        activeTenantId: payload.activeTenantId,
        tenantIds: payload.tenantIds,
        roles: payload.roles,
        permissions: payload.permissions,
        isSuperAdmin: payload.isSuperAdmin,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
