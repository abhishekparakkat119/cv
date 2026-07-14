import { Injectable } from '@nestjs/common';
import { ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class RetailPerformanceService {
  constructor(private readonly prisma: PrismaService) {}

  async get(tenantId: string, fromStr?: string, toStr?: string, locationId?: string) {
    const to = toStr ? new Date(toStr) : new Date();
    const from = fromStr
      ? new Date(fromStr)
      : new Date(to.getTime() - 6 * 24 * 60 * 60 * 1000);
    if (from > to) throw new ValidationError('from must be <= to');

    const [walkIns, invoices, footfall, targets, locations] = await Promise.all([
      this.prisma.walkIn.findMany({
        where: {
          tenantId,
          arrivedAt: { gte: from, lte: to },
          ...(locationId ? { locationId } : {}),
        },
      }),
      this.prisma.retailInvoice.findMany({
        where: {
          tenantId,
          status: 'issued',
          issuedAt: { gte: from, lte: to },
          ...(locationId ? { locationId } : {}),
        },
        include: {
          salesperson: { select: { id: true, name: true } },
          location: { select: { id: true, code: true, name: true } },
        },
      }),
      this.prisma.footfallSnapshot.findMany({
        where: {
          tenantId,
          date: { gte: from, lte: to },
          ...(locationId ? { locationId } : {}),
        },
      }),
      this.prisma.salesTarget.findMany({
        where: {
          tenantId,
          periodType: 'daily',
          periodStart: { gte: from, lte: to },
          ...(locationId ? { locationId } : {}),
        },
      }),
      this.prisma.location.findMany({
        where: {
          tenantId,
          deletedAt: null,
          type: 'store',
          ...(locationId ? { id: locationId } : {}),
        },
      }),
    ]);

    const storeMap = new Map<
      string,
      {
        locationId: string;
        code: string;
        name: string;
        walkIns: number;
        invoices: number;
        revenue: number;
        footfall: number;
        target: number;
      }
    >();

    for (const loc of locations) {
      storeMap.set(loc.id, {
        locationId: loc.id,
        code: loc.code,
        name: loc.name,
        walkIns: 0,
        invoices: 0,
        revenue: 0,
        footfall: 0,
        target: 0,
      });
    }

    for (const w of walkIns) {
      const row = storeMap.get(w.locationId);
      if (row) row.walkIns += 1;
    }
    for (const inv of invoices) {
      const row = storeMap.get(inv.locationId);
      if (row) {
        row.invoices += 1;
        row.revenue += Number(inv.grandTotal);
      }
    }
    for (const f of footfall) {
      const row = storeMap.get(f.locationId);
      if (row) row.footfall += f.count;
    }
    for (const t of targets) {
      if (!t.locationId || t.userId) continue;
      const row = storeMap.get(t.locationId);
      if (row) row.target += Number(t.targetAmount);
    }

    const stores = [...storeMap.values()]
      .map((s) => {
        const denominator = s.footfall > 0 ? s.footfall : s.walkIns;
        return {
          ...s,
          conversionRate:
            denominator > 0 ? Number((s.invoices / denominator).toFixed(4)) : 0,
          avgBilling: s.invoices > 0 ? Math.round(s.revenue / s.invoices) : 0,
          targetAchievement:
            s.target > 0 ? Number((s.revenue / s.target).toFixed(4)) : null,
        };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .map((s, idx) => ({ rank: idx + 1, ...s }));

    const salespersonMap = new Map<
      string,
      { userId: string; name: string; invoices: number; revenue: number }
    >();
    for (const inv of invoices) {
      if (!inv.salespersonId) continue;
      const current = salespersonMap.get(inv.salespersonId) ?? {
        userId: inv.salespersonId,
        name: inv.salesperson?.name ?? 'Unknown',
        invoices: 0,
        revenue: 0,
      };
      current.invoices += 1;
      current.revenue += Number(inv.grandTotal);
      salespersonMap.set(inv.salespersonId, current);
    }

    const salespeople = [...salespersonMap.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .map((s, idx) => ({
        rank: idx + 1,
        ...s,
        avgBilling: s.invoices > 0 ? Math.round(s.revenue / s.invoices) : 0,
      }));

    const totalWalkIns = walkIns.length;
    const totalInvoices = invoices.length;
    const totalRevenue = invoices.reduce((s, i) => s + Number(i.grandTotal), 0);
    const totalFootfall = footfall.reduce((s, f) => s + f.count, 0);
    const denom = totalFootfall > 0 ? totalFootfall : totalWalkIns;

    return {
      range: {
        from: from.toISOString().slice(0, 10),
        to: to.toISOString().slice(0, 10),
      },
      summary: {
        walkIns: totalWalkIns,
        invoices: totalInvoices,
        revenue: totalRevenue,
        footfall: totalFootfall,
        conversionRate: denom > 0 ? Number((totalInvoices / denom).toFixed(4)) : 0,
        avgBilling:
          totalInvoices > 0 ? Math.round(totalRevenue / totalInvoices) : 0,
      },
      stores,
      salespeople,
    };
  }
}
