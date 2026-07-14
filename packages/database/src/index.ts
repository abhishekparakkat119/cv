import { PrismaClient } from '@prisma/client';

export * from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/** Set PostgreSQL session variables used by RLS policies. */
export async function setTenantContext(
  client: PrismaClient,
  tenantId: string | null,
  userId?: string | null,
): Promise<void> {
  if (tenantId) {
    await client.$executeRawUnsafe(
      `SELECT set_config('app.tenant_id', $1, true)`,
      tenantId,
    );
  }
  if (userId) {
    await client.$executeRawUnsafe(
      `SELECT set_config('app.user_id', $1, true)`,
      userId,
    );
  }
}
