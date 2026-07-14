import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PermissionCode, RoleCode } from '@parakkat/domain';

export type AuthUser = {
  userId: string;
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

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: PermissionCode[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest<{ user: AuthUser }>();
    return request.user;
  },
);

export const TenantId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | null => {
    const request = ctx.switchToHttp().getRequest<{
      user?: AuthUser;
      headers: Record<string, string | undefined>;
    }>();
    return (
      (request.headers['x-tenant-id'] as string | undefined) ??
      request.user?.activeTenantId ??
      null
    );
  },
);
