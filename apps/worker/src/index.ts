/**
 * Phase 3 worker — daily KPI rollup heartbeat.
 * Full invoice/order materialization arrives with Offline Retail + Ecommerce phases.
 */
import { PrismaClient } from '@parakkat/database';

async function main() {
  const prisma = new PrismaClient();
  const tenants = await prisma.tenant.findMany({
    where: { deletedAt: null, status: 'ACTIVE' },
    select: { id: true, slug: true },
  });

  const today = new Date();
  const periodStart = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );

  for (const tenant of tenants) {
    const existing = await prisma.kpiSnapshot.findFirst({
      where: {
        tenantId: tenant.id,
        locationId: null,
        metric: 'rollup_heartbeat',
        grain: 'day',
        periodStart,
      },
    });
    if (existing) {
      await prisma.kpiSnapshot.update({
        where: { id: existing.id },
        data: { valueInt: BigInt(Date.now()) },
      });
    } else {
      await prisma.kpiSnapshot.create({
        data: {
          tenantId: tenant.id,
          metric: 'rollup_heartbeat',
          grain: 'day',
          periodStart,
          valueInt: BigInt(Date.now()),
        },
      });
    }
  }

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      service: 'parakkat-os-worker',
      phase: 3,
      status: 'rollup_complete',
      tenants: tenants.map((t) => t.slug),
      timestamp: new Date().toISOString(),
    }),
  );

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  process.exit(1);
});
