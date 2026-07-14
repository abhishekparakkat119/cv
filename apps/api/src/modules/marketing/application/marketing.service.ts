import { Injectable } from '@nestjs/common';
import { ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import { MarketingConnectService } from './marketing-connect.service';

@Injectable()
export class MarketingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connect: MarketingConnectService,
    private readonly audit: AuditService,
  ) {}

  async syncDemo(tenantId: string, actorUserId: string) {
    // Ensure accounts exist (create demo if missing)
    for (const platform of ['meta', 'google'] as const) {
      const existing = await this.prisma.adAccount.findFirst({
        where: { tenantId, platform },
      });
      if (!existing) {
        await this.connect.connect({
          tenantId,
          actorUserId,
          platform,
          accessToken: 'demo',
          accountId: platform === 'meta' ? 'act_demo_meta' : 'customers/demo-google',
          mode: 'demo',
          pixelId: platform === 'meta' ? 'pixel_demo' : undefined,
          conversionActionId:
            platform === 'google' ? 'conversions/demo_purchase' : undefined,
        });
      }
    }

    const accounts = await this.prisma.adAccount.findMany({ where: { tenantId } });
    const created: string[] = [];
    for (const account of accounts) {
      const campaigns =
        account.platform === 'meta'
          ? [
              {
                externalId: 'meta_camp_bridal',
                name: 'Meta Bridal Lookalike',
                objective: 'CONVERSIONS',
                channel: 'social',
              },
              {
                externalId: 'meta_camp_retarget',
                name: 'Meta Cart Retargeting',
                objective: 'SALES',
                channel: 'social',
              },
            ]
          : [
              {
                externalId: 'gads_camp_search',
                name: 'Google Brand Search',
                objective: 'SEARCH',
                channel: 'search',
              },
              {
                externalId: 'gads_camp_shopping',
                name: 'Google Shopping Jewels',
                objective: 'SHOPPING',
                channel: 'shopping',
              },
            ];

      for (const c of campaigns) {
        const campaign = await this.prisma.campaign.upsert({
          where: {
            tenantId_externalId: { tenantId, externalId: c.externalId },
          },
          update: {
            name: c.name,
            status: 'active',
            objective: c.objective,
            channel: c.channel,
            adAccountId: account.id,
          },
          create: {
            tenantId,
            adAccountId: account.id,
            externalId: c.externalId,
            name: c.name,
            status: 'active',
            objective: c.objective,
            channel: c.channel,
          },
        });
        created.push(campaign.name);

        for (let i = 0; i < 7; i++) {
          const day = new Date();
          day.setUTCHours(0, 0, 0, 0);
          day.setUTCDate(day.getUTCDate() - i);
          const spend = BigInt(8000000 + i * 250000 + (account.platform === 'meta' ? 500000 : 0));
          const clicks = BigInt(120 + i * 8);
          const impressions = clicks * 18n;
          const conversions = BigInt(2 + (i % 3));
          const revenue = conversions * 15000000n;
          await this.prisma.campaignDailyStat.upsert({
            where: {
              campaignId_date: { campaignId: campaign.id, date: day },
            },
            update: {
              spend,
              clicks,
              impressions,
              conversions,
              revenueAttributed: revenue,
            },
            create: {
              tenantId,
              campaignId: campaign.id,
              date: day,
              spend,
              clicks,
              impressions,
              conversions,
              revenueAttributed: revenue,
            },
          });
        }
      }
    }

    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const budgetExisting = await this.prisma.marketingBudget.findFirst({
      where: {
        tenantId,
        periodType: 'monthly',
        periodStart: monthStart,
        platform: null,
      },
    });
    if (!budgetExisting) {
      await this.prisma.marketingBudget.create({
        data: {
          tenantId,
          platform: null,
          periodType: 'monthly',
          periodStart: monthStart,
          amount: BigInt(50_00_000_00), // ₹50L
          notes: 'Seed monthly paid media budget',
        },
      });
    }

    await this.audit.record({
      tenantId,
      actorUserId,
      action: 'marketing.sync.demo',
      entityType: 'marketing_sync',
      entityId: tenantId,
      after: { campaigns: created.length },
    });

    return { campaigns: created.length, days: 7 };
  }

  async listCampaigns(tenantId: string) {
    const rows = await this.prisma.campaign.findMany({
      where: { tenantId },
      include: {
        adAccount: { select: { id: true, platform: true, name: true, externalId: true } },
        dailyStats: { orderBy: { date: 'desc' }, take: 7 },
      },
      orderBy: { name: 'asc' },
    });
    return rows.map((c) => ({
      ...c,
      dailyStats: c.dailyStats.map((s) => ({
        ...s,
        spend: s.spend.toString(),
        impressions: s.impressions.toString(),
        clicks: s.clicks.toString(),
        conversions: s.conversions.toString(),
        revenueAttributed: s.revenueAttributed.toString(),
      })),
      totals: c.dailyStats.reduce(
        (acc, s) => {
          acc.spend += Number(s.spend);
          acc.conversions += Number(s.conversions);
          acc.revenue += Number(s.revenueAttributed);
          return acc;
        },
        { spend: 0, conversions: 0, revenue: 0 },
      ),
    }));
  }

  async campaignStats(tenantId: string, campaignId: string) {
    const campaign = await this.prisma.campaign.findFirst({
      where: { id: campaignId, tenantId },
      include: {
        adAccount: true,
        dailyStats: { orderBy: { date: 'asc' }, take: 30 },
      },
    });
    if (!campaign) throw new ValidationError('Campaign not found');
    return {
      ...campaign,
      dailyStats: campaign.dailyStats.map((s) => ({
        ...s,
        spend: s.spend.toString(),
        impressions: s.impressions.toString(),
        clicks: s.clicks.toString(),
        conversions: s.conversions.toString(),
        revenueAttributed: s.revenueAttributed.toString(),
      })),
    };
  }

  async attribution(tenantId: string, model: 'last_click' | 'linear' = 'last_click') {
    const stats = await this.prisma.campaignDailyStat.findMany({
      where: { tenantId },
      include: {
        campaign: {
          include: { adAccount: { select: { platform: true, name: true } } },
        },
      },
    });

    const byCampaign = new Map<
      string,
      {
        campaignId: string;
        name: string;
        platform: string;
        spend: number;
        conversions: number;
        revenue: number;
      }
    >();

    for (const s of stats) {
      const row = byCampaign.get(s.campaignId) ?? {
        campaignId: s.campaignId,
        name: s.campaign.name,
        platform: s.campaign.adAccount.platform,
        spend: 0,
        conversions: 0,
        revenue: 0,
      };
      row.spend += Number(s.spend);
      row.conversions += Number(s.conversions);
      row.revenue += Number(s.revenueAttributed);
      byCampaign.set(s.campaignId, row);
    }

    const campaigns = [...byCampaign.values()].map((c) => ({
      ...c,
      roas: c.spend > 0 ? Number((c.revenue / c.spend).toFixed(2)) : null,
      cac: c.conversions > 0 ? Math.round(c.spend / c.conversions) : null,
      weight: model === 'linear' ? 1 : c.conversions,
    }));

    const totalSpend = campaigns.reduce((s, c) => s + c.spend, 0);
    const totalRevenue = campaigns.reduce((s, c) => s + c.revenue, 0);
    const totalConversions = campaigns.reduce((s, c) => s + c.conversions, 0);

    // Last-click: attribute 100% of revenue to highest-conversion campaign per platform
    // Linear: equal share already in row revenue from sync
    const attributed = campaigns
      .map((c) => ({
        ...c,
        attributedRevenue:
          model === 'last_click'
            ? c.revenue
            : totalRevenue > 0
              ? Math.round(totalRevenue / Math.max(campaigns.length, 1))
              : 0,
      }))
      .sort((a, b) => b.attributedRevenue - a.attributedRevenue);

    return {
      model,
      summary: {
        spend: totalSpend,
        revenue: totalRevenue,
        conversions: totalConversions,
        roas: totalSpend > 0 ? Number((totalRevenue / totalSpend).toFixed(2)) : null,
        mer: totalSpend > 0 ? Number((totalRevenue / totalSpend).toFixed(2)) : null,
        cac:
          totalConversions > 0
            ? Math.round(totalSpend / totalConversions)
            : null,
      },
      campaigns: attributed,
    };
  }

  async listBudgets(tenantId: string) {
    const rows = await this.prisma.marketingBudget.findMany({
      where: { tenantId },
      orderBy: { periodStart: 'desc' },
    });
    return rows.map((r) => ({ ...r, amount: r.amount.toString() }));
  }

  async upsertBudget(input: {
    tenantId: string;
    actorUserId: string;
    platform?: string;
    periodType: 'monthly' | 'daily';
    periodStart: string;
    amount: string | number;
    notes?: string;
  }) {
    if (!['monthly', 'daily'].includes(input.periodType)) {
      throw new ValidationError('periodType must be monthly or daily');
    }
    const amount = BigInt(input.amount);
    if (amount <= 0n) throw new ValidationError('amount must be > 0');
    const periodStart = new Date(input.periodStart);
    const existing = await this.prisma.marketingBudget.findFirst({
      where: {
        tenantId: input.tenantId,
        platform: input.platform ?? null,
        periodType: input.periodType,
        periodStart,
      },
    });
    const row = existing
      ? await this.prisma.marketingBudget.update({
          where: { id: existing.id },
          data: { amount, notes: input.notes },
        })
      : await this.prisma.marketingBudget.create({
          data: {
            tenantId: input.tenantId,
            platform: input.platform,
            periodType: input.periodType,
            periodStart,
            amount,
            notes: input.notes,
          },
        });
    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'marketing.budget.upserted',
      entityType: 'marketing_budget',
      entityId: row.id,
      after: { ...row, amount: row.amount.toString() },
    });
    return { ...row, amount: row.amount.toString() };
  }

  async budgetRoasDashboard(tenantId: string) {
    const attribution = await this.attribution(tenantId, 'last_click');
    const budgets = await this.listBudgets(tenantId);
    const monthly = budgets.find((b) => b.periodType === 'monthly');
    const budgetAmount = monthly ? Number(monthly.amount) : 0;
    return {
      ...attribution.summary,
      budget: budgetAmount,
      budgetUtilization:
        budgetAmount > 0
          ? Number((attribution.summary.spend / budgetAmount).toFixed(4))
          : null,
      campaigns: attribution.campaigns,
      lookerStudio: {
        guidance:
          'Connect Looker Studio to Postgres views campaign_daily_stats + conversion_events, or export CSV from /marketing/campaigns.',
        suggestedBlends: [
          'campaign_daily_stats ⋈ campaigns ⋈ ad_accounts',
          'conversion_events filtered by platform meta_capi|google_oci',
        ],
        bigQuery: 'Optional later — stream stats via scheduled export job',
      },
    };
  }
}
