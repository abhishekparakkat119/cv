/**
 * Phase 7 worker — KPI rollup heartbeat + pending notification dispatch recount.
 * Durable Temporal/BullMQ runners land as ops hardens; API inline saga covers journeys now.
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

  const queued = await prisma.notificationDispatch.count({
    where: { status: 'queued' },
  });
  const runsToday = await prisma.workflowRun.count({
    where: { startedAt: { gte: periodStart } },
  });

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      service: 'parakkat-os-worker',
      phase: 7,
      status: 'rollup_complete',
      queuedNotifications: queued,
      workflowRunsToday: runsToday,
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
