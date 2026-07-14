import {
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';

export const RequestTenantId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest<{ tenantId?: string }>();
    if (!request.tenantId) {
      throw new ForbiddenException('Tenant context missing');
    }
    return request.tenantId;
  },
);
