import { Injectable } from '@nestjs/common';
import { Prisma } from '@parakkat/database';
import { ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

type Range = { from: Date; to: Date };

const MONEY_METRICS = new Set([
  'revenue',
  'revenue_offline',
  'revenue_online',
  'profit',
  'cac',
  'ltv',
  'avg_billing',
  'ad_spend',
]);

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async executiveSummary(
    tenantId: string,
    fromStr?: string,
    toStr?: string,
    locationId?: string,
  ) {
    const range = resolveRange(fromStr, toStr);
    const snapshots = await this.prisma.kpiSnapshot.findMany({
      where: {
        tenantId,
        grain: 'day',
        periodStart: { gte: range.from, lte: range.to },
        ...(locationId ? { locationId } : { locationId: null }),
      },
    });

    const totals = aggregateMetrics(snapshots);
    const series = await this.kpiSeries(tenantId, {
      metrics: ['revenue', 'revenue_offline', 'revenue_online', 'roas', 'footfall'],
      grain: 'day',
      from: range.from,
      to: range.to,
      locationId,
    });

    const [storeRanking, salespersonRanking, recommendations, locations] =
      await Promise.all([
        this.storeRanking(tenantId, range),
        this.salespersonRanking(tenantId, range),
        this.prisma.aiRecommendation.findMany({
          where: { tenantId, status: 'active' },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        this.prisma.location.findMany({
          where: { tenantId, deletedAt: null, type: 'store' },
          select: { id: true, code: true, name: true },
          orderBy: { name: 'asc' },
        }),
      ]);

    return {
      tenantId,
      currency: 'INR',
      range: {
        from: range.from.toISOString().slice(0, 10),
        to: range.to.toISOString().slice(0, 10),
      },
      locationId: locationId ?? null,
      locations,
      revenue: {
        total: totals.revenue ?? 0,
        offline: totals.revenue_offline ?? 0,
        online: totals.revenue_online ?? 0,
        currency: 'INR',
      },
      profit: { value: totals.profit ?? 0, currency: 'INR' },
      marketing: {
        roas: totals.roas ?? 0,
        mer: totals.mer ?? 0,
        cac: totals.cac ?? 0,
        adSpend: totals.ad_spend ?? 0,
        currency: 'INR',
      },
      customers: {
        ltv: totals.ltv ?? 0,
        retentionRate: totals.retention_rate ?? 0,
        repeatPurchaseRate: totals.repeat_purchase_rate ?? 0,
      },
      retail: {
        footfall: totals.footfall ?? 0,
        conversionRate: totals.conversion_rate ?? 0,
        avgBilling: totals.avg_billing ?? 0,
      },
      inventory: {
        skuInStock: totals.inventory_skus ?? 0,
        stockoutRisk: totals.stockout_risk ?? 0,
      },
      rankings: {
        stores: storeRanking,
        salespeople: salespersonRanking,
      },
      series,
      aiRecommendations: recommendations,
    };
  }

  async kpiSeries(
    tenantId: string,
    opts: {
      metrics: string[];
      grain?: 'day' | 'week' | 'month';
      from: Date;
      to: Date;
      locationId?: string;
    },
  ) {
    const grain = opts.grain ?? 'day';
    const rows = await this.prisma.kpiSnapshot.findMany({
      where: {
        tenantId,
        grain,
        metric: { in: opts.metrics },
        periodStart: { gte: opts.from, lte: opts.to },
        ...(opts.locationId ? { locationId: opts.locationId } : { locationId: null }),
      },
      orderBy: { periodStart: 'asc' },
    });

    const byMetric: Record<string, Array<{ date: string; value: number }>> = {};
    for (const metric of opts.metrics) byMetric[metric] = [];

    for (const row of rows) {
      const value = Number(row.valueNum ?? row.valueInt ?? 0);
      byMetric[row.metric]?.push({
        date: row.periodStart.toISOString().slice(0, 10),
        value: MONEY_METRICS.has(row.metric) ? value : value,
      });
    }
    return byMetric;
  }

  async storeRanking(tenantId: string, range: Range) {
    const rows = await this.prisma.kpiSnapshot.findMany({
      where: {
        tenantId,
        metric: 'revenue',
        grain: 'day',
        locationId: { not: null },
        periodStart: { gte: range.from, lte: range.to },
      },
      include: { location: { select: { id: true, code: true, name: true } } },
    });

    const map = new Map<
      string,
      { locationId: string; code: string; name: string; revenue: number }
    >();
    for (const row of rows) {
      if (!row.locationId || !row.location) continue;
      const current = map.get(row.locationId) ?? {
        locationId: row.locationId,
        code: row.location.code,
        name: row.location.name,
        revenue: 0,
      };
      current.revenue += Number(row.valueInt ?? row.valueNum ?? 0);
      map.set(row.locationId, current);
    }

    return [...map.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .map((r, idx) => ({ rank: idx + 1, ...r }));
  }

  async salespersonRanking(tenantId: string, range: Range) {
    const rows = await this.prisma.kpiSnapshot.findMany({
      where: {
        tenantId,
        metric: 'salesperson_revenue',
        grain: 'day',
        periodStart: { gte: range.from, lte: range.to },
      },
    });

    const map = new Map<string, { userId: string; name: string; revenue: number }>();
    for (const row of rows) {
      const dims = (row.dimensions ?? {}) as { userId?: string; name?: string };
      if (!dims.userId) continue;
      const current = map.get(dims.userId) ?? {
        userId: dims.userId,
        name: dims.name ?? 'Unknown',
        revenue: 0,
      };
      current.revenue += Number(row.valueInt ?? row.valueNum ?? 0);
      map.set(dims.userId, current);
    }

    return [...map.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .map((r, idx) => ({ rank: idx + 1, ...r }));
  }

  async compare(
    tenantId: string,
    dimension: 'store' | 'product' | 'campaign',
    fromStr?: string,
    toStr?: string,
  ) {
    const range = resolveRange(fromStr, toStr);
    if (dimension === 'store') {
      return {
        dimension,
        range: {
          from: range.from.toISOString().slice(0, 10),
          to: range.to.toISOString().slice(0, 10),
        },
        items: await this.storeRanking(tenantId, range),
      };
    }

    // Product / campaign comparisons will be wired when ecommerce + marketing modules land.
    const metric =
      dimension === 'product' ? 'product_revenue' : 'campaign_revenue';
    const rows = await this.prisma.kpiSnapshot.findMany({
      where: {
        tenantId,
        metric,
        grain: 'day',
        periodStart: { gte: range.from, lte: range.to },
      },
    });

    const map = new Map<string, { id: string; name: string; revenue: number }>();
    for (const row of rows) {
      const dims = (row.dimensions ?? {}) as { id?: string; name?: string };
      const id = dims.id ?? 'unknown';
      const current = map.get(id) ?? {
        id,
        name: dims.name ?? id,
        revenue: 0,
      };
      current.revenue += Number(row.valueInt ?? row.valueNum ?? 0);
      map.set(id, current);
    }

    return {
      dimension,
      range: {
        from: range.from.toISOString().slice(0, 10),
        to: range.to.toISOString().slice(0, 10),
      },
      items: [...map.values()]
        .sort((a, b) => b.revenue - a.revenue)
        .map((r, idx) => ({ rank: idx + 1, ...r })),
    };
  }

  async createExport(
    tenantId: string,
    userId: string,
    format: 'pdf' | 'xlsx',
    fromStr?: string,
    toStr?: string,
    locationId?: string,
  ) {
    if (format !== 'pdf' && format !== 'xlsx') {
      throw new ValidationError('format must be pdf or xlsx');
    }
    const summary = await this.executiveSummary(
      tenantId,
      fromStr,
      toStr,
      locationId,
    );

    const job = await this.prisma.exportJob.create({
      data: {
        tenantId,
        requestedBy: userId,
        format,
        status: 'ready',
        payload: summary as unknown as Prisma.InputJsonValue,
        resultUrl: `memory://exports/${format}/${tenantId}/${Date.now()}`,
        completedAt: new Date(),
      },
    });

    await this.audit.record({
      tenantId,
      actorUserId: userId,
      action: 'analytics.export.created',
      entityType: 'export_job',
      entityId: job.id,
      after: { format, status: job.status },
    });

    return {
      id: job.id,
      format: job.format,
      status: job.status,
      resultUrl: job.resultUrl,
      download: this.buildExportContent(format, summary),
    };
  }

  private buildExportContent(
    format: 'pdf' | 'xlsx',
    summary: Awaited<ReturnType<AnalyticsService['executiveSummary']>>,
  ) {
    // Phase 3: structured export payload. Binary PDF/XLSX generation lands with reports module.
    if (format === 'xlsx') {
      const rows = [
        ['Metric', 'Value'],
        ['Revenue Total (paise)', String(summary.revenue.total)],
        ['Revenue Offline (paise)', String(summary.revenue.offline)],
        ['Revenue Online (paise)', String(summary.revenue.online)],
        ['Profit (paise)', String(summary.profit.value)],
        ['ROAS', String(summary.marketing.roas)],
        ['MER', String(summary.marketing.mer)],
        ['CAC (paise)', String(summary.marketing.cac)],
        ['LTV (paise)', String(summary.customers.ltv)],
        ['Footfall', String(summary.retail.footfall)],
        ['Conversion Rate', String(summary.retail.conversionRate)],
      ];
      return {
        contentType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `parakkat-executive-${summary.range.from}_${summary.range.to}.csv`,
        // CSV-compatible body for immediate download until xlsx lib is added
        body: rows.map((r) => r.join(',')).join('\n'),
        note: 'Phase 3 returns CSV-compatible payload; native XLSX in Reports phase.',
      };
    }

    return {
      contentType: 'application/pdf',
      filename: `parakkat-executive-${summary.range.from}_${summary.range.to}.json`,
      body: JSON.stringify(
        {
          title: 'Parakkat OS Executive Summary',
          ...summary,
        },
        null,
        2,
      ),
      note: 'Phase 3 returns JSON summary payload; native PDF in Reports phase.',
    };
  }

  /** Materialize / refresh demo+rollup snapshots for a tenant date range. */
  async rollupDaily(tenantId: string, date = startOfDay(new Date())) {
    // Placeholder for Phase 4+ real rollups from invoices/orders.
    // For now, ensures tenant has a snapshot row for "rollup_heartbeat".
    await this.prisma.kpiSnapshot.upsert({
      where: {
        tenantId_locationId_metric_grain_periodStart: {
          tenantId,
          locationId: null as unknown as string,
          metric: 'rollup_heartbeat',
          grain: 'day',
          periodStart: date,
        },
      },
      update: { valueInt: BigInt(Date.now()) },
      create: {
        tenantId,
        locationId: null,
        metric: 'rollup_heartbeat',
        grain: 'day',
        periodStart: date,
        valueInt: BigInt(Date.now()),
      },
    }).catch(async () => {
      const existing = await this.prisma.kpiSnapshot.findFirst({
        where: {
          tenantId,
          locationId: null,
          metric: 'rollup_heartbeat',
          grain: 'day',
          periodStart: date,
        },
      });
      if (existing) {
        await this.prisma.kpiSnapshot.update({
          where: { id: existing.id },
          data: { valueInt: BigInt(Date.now()) },
        });
      } else {
        await this.prisma.kpiSnapshot.create({
          data: {
            tenantId,
            metric: 'rollup_heartbeat',
            grain: 'day',
            periodStart: date,
            valueInt: BigInt(Date.now()),
          },
        });
      }
    });
    return { ok: true, tenantId, date: date.toISOString().slice(0, 10) };
  }
}

function resolveRange(fromStr?: string, toStr?: string): Range {
  const to = toStr ? startOfDay(new Date(toStr)) : startOfDay(new Date());
  const from = fromStr
    ? startOfDay(new Date(fromStr))
    : new Date(to.getTime() - 13 * 24 * 60 * 60 * 1000);
  if (from > to) throw new ValidationError('from must be <= to');
  return { from, to };
}

function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function aggregateMetrics(
  snapshots: Array<{ metric: string; valueNum: Prisma.Decimal | null; valueInt: bigint | null }>,
) {
  const sums: Record<string, number> = {};
  const counts: Record<string, number> = {};
  const avgMetrics = new Set([
    'roas',
    'mer',
    'conversion_rate',
    'retention_rate',
    'repeat_purchase_rate',
    'cac',
    'ltv',
    'avg_billing',
  ]);
  const latestMetrics = new Set(['inventory_skus', 'stockout_risk']);

  for (const row of snapshots) {
    const value = Number(row.valueNum ?? row.valueInt ?? 0);
    if (latestMetrics.has(row.metric)) {
      sums[row.metric] = value;
      continue;
    }
    sums[row.metric] = (sums[row.metric] ?? 0) + value;
    counts[row.metric] = (counts[row.metric] ?? 0) + 1;
  }

  for (const metric of avgMetrics) {
    if (counts[metric]) {
      sums[metric] = sums[metric]! / counts[metric]!;
    }
  }

  return sums;
}
