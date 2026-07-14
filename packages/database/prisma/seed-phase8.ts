import type { PrismaClient } from '@prisma/client';

/** Demo Meta/Google campaigns + stats + monthly budget (credentials via API connect). */
export async function seedPhase8Marketing(
  prisma: PrismaClient,
  tenantId: string,
): Promise<void> {
  const meta = await prisma.adAccount.upsert({
    where: {
      tenantId_platform_externalId: {
        tenantId,
        platform: 'meta',
        externalId: 'act_demo_meta',
      },
    },
    create: {
      tenantId,
      platform: 'meta',
      externalId: 'act_demo_meta',
      name: 'Parakkat Jewels Meta Ads',
      status: 'active',
      currency: 'INR',
      metadata: { mode: 'demo' },
    },
    update: {
      name: 'Parakkat Jewels Meta Ads',
      status: 'active',
      metadata: { mode: 'demo' },
    },
  });

  const google = await prisma.adAccount.upsert({
    where: {
      tenantId_platform_externalId: {
        tenantId,
        platform: 'google',
        externalId: 'customers/demo-google',
      },
    },
    create: {
      tenantId,
      platform: 'google',
      externalId: 'customers/demo-google',
      name: 'Parakkat Jewels Google Ads',
      status: 'active',
      currency: 'INR',
      metadata: { mode: 'demo' },
    },
    update: {
      name: 'Parakkat Jewels Google Ads',
      status: 'active',
      metadata: { mode: 'demo' },
    },
  });

  const campaignDefs = [
    {
      accountId: meta.id,
      externalId: 'meta_camp_bridal',
      name: 'Meta Bridal Lookalike',
      objective: 'CONVERSIONS',
      channel: 'social',
      baseSpend: 9_000_000n,
    },
    {
      accountId: meta.id,
      externalId: 'meta_camp_retarget',
      name: 'Meta Cart Retargeting',
      objective: 'SALES',
      channel: 'social',
      baseSpend: 6_500_000n,
    },
    {
      accountId: google.id,
      externalId: 'gads_camp_search',
      name: 'Google Brand Search',
      objective: 'SEARCH',
      channel: 'search',
      baseSpend: 7_200_000n,
    },
    {
      accountId: google.id,
      externalId: 'gads_camp_shopping',
      name: 'Google Shopping Jewels',
      objective: 'SHOPPING',
      channel: 'shopping',
      baseSpend: 5_800_000n,
    },
  ];

  for (const c of campaignDefs) {
    const camp = await prisma.campaign.upsert({
      where: {
        tenantId_externalId: { tenantId, externalId: c.externalId },
      },
      create: {
        tenantId,
        adAccountId: c.accountId,
        externalId: c.externalId,
        name: c.name,
        status: 'active',
        objective: c.objective,
        channel: c.channel,
      },
      update: {
        name: c.name,
        status: 'active',
        adAccountId: c.accountId,
        objective: c.objective,
        channel: c.channel,
      },
    });

    for (let i = 0; i < 7; i++) {
      const day = new Date();
      day.setUTCHours(0, 0, 0, 0);
      day.setUTCDate(day.getUTCDate() - i);
      const spend = c.baseSpend + BigInt(i) * 250_000n;
      const clicks = 120n + BigInt(i) * 8n;
      const impressions = clicks * 18n;
      const conversions = BigInt(2 + (i % 3));
      const revenueAttributed = conversions * 15_000_000n;
      await prisma.campaignDailyStat.upsert({
        where: {
          campaignId_date: { campaignId: camp.id, date: day },
        },
        create: {
          tenantId,
          campaignId: camp.id,
          date: day,
          spend,
          impressions,
          clicks,
          conversions,
          revenueAttributed,
        },
        update: {
          spend,
          impressions,
          clicks,
          conversions,
          revenueAttributed,
        },
      });
    }
  }

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const existingBudget = await prisma.marketingBudget.findFirst({
    where: {
      tenantId,
      periodType: 'monthly',
      periodStart: monthStart,
      platform: null,
    },
  });
  if (!existingBudget) {
    await prisma.marketingBudget.create({
      data: {
        tenantId,
        platform: null,
        periodType: 'monthly',
        periodStart: monthStart,
        amount: BigInt(50_00_000_00),
        notes: 'Seed monthly paid media budget',
      },
    });
  }

  console.log('Seeded Phase 8 marketing demo for', tenantId);
}
