import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthUser } from '../decorators/auth.decorators';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: AuthUser;
      tenantId?: string;
    }>();

    const user = request.user;
    if (!user) {
      throw new ForbiddenException('Unauthenticated');
    }

    const headerTenant = request.headers['x-tenant-id'];
    const tenantId = headerTenant ?? user.activeTenantId;
    if (!tenantId) {
      throw new ForbiddenException('X-Tenant-Id is required');
    }

    if (!user.isSuperAdmin && !user.tenantIds.includes(tenantId)) {
      throw new ForbiddenException('User is not a member of this tenant');
    }

    request.tenantId = tenantId;
    return true;
  }
}
