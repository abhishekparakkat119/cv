import { Injectable } from '@nestjs/common';
import { ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import { LedgerService } from './ledger.service';

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  async listLedger(
    tenantId: string,
    opts: { from?: string; to?: string; accountCode?: string } = {},
  ) {
    const rows = await this.prisma.ledgerEntry.findMany({
      where: {
        tenantId,
        ...(opts.accountCode ? { accountCode: opts.accountCode } : {}),
        ...(opts.from || opts.to
          ? {
              occurredAt: {
                ...(opts.from ? { gte: new Date(opts.from) } : {}),
                ...(opts.to ? { lte: new Date(opts.to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { occurredAt: 'desc' },
      take: 200,
    });
    return rows.map((r) => ({ ...r, amount: r.amount.toString() }));
  }

  async listExpenses(tenantId: string) {
    const rows = await this.prisma.expense.findMany({
      where: { tenantId },
      orderBy: { incurredAt: 'desc' },
      take: 100,
    });
    return rows.map((r) => ({ ...r, amount: r.amount.toString() }));
  }

  async createExpense(input: {
    tenantId: string;
    actorUserId: string;
    category: string;
    amount: string | number;
    incurredAt?: string;
    vendorName?: string;
    notes?: string;
  }) {
    if (!input.category?.trim()) throw new ValidationError('category is required');
    const amount = BigInt(input.amount);
    if (amount <= 0n) throw new ValidationError('amount must be > 0');
    const incurredAt = input.incurredAt ? new Date(input.incurredAt) : new Date();

    const expense = await this.prisma.$transaction(async (tx) => {
      const row = await tx.expense.create({
        data: {
          tenantId: input.tenantId,
          category: input.category.trim(),
          amount,
          incurredAt,
          vendorName: input.vendorName,
          notes: input.notes,
        },
      });
      await this.ledger.postExpense({
        tenantId: input.tenantId,
        amount,
        occurredAt: incurredAt,
        category: row.category,
        referenceId: row.id,
        memo: row.notes ?? row.category,
        tx,
      });
      return row;
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'finance.expense.created',
      entityType: 'expense',
      entityId: expense.id,
      after: { ...expense, amount: expense.amount.toString() },
    });

    return { ...expense, amount: expense.amount.toString() };
  }

  async summary(tenantId: string, fromStr?: string, toStr?: string) {
    const to = toStr ? new Date(toStr) : new Date();
    const from = fromStr
      ? new Date(fromStr)
      : new Date(to.getTime() - 29 * 24 * 60 * 60 * 1000);

    const entries = await this.prisma.ledgerEntry.findMany({
      where: { tenantId, occurredAt: { gte: from, lte: to } },
    });

    let revenueOffline = 0;
    let revenueOnline = 0;
    let expenses = 0;
    let cashDebit = 0;
    let cashCredit = 0;

    for (const e of entries) {
      const amt = Number(e.amount);
      if (e.accountCode === '4000-revenue-offline' && e.direction === 'credit') {
        revenueOffline += amt;
      } else if (e.accountCode === '4000-revenue-online' && e.direction === 'credit') {
        revenueOnline += amt;
      } else if (e.accountCode.startsWith('5000-expense') && e.direction === 'debit') {
        expenses += amt;
      } else if (e.accountCode === '1000-cash') {
        if (e.direction === 'debit') cashDebit += amt;
        else cashCredit += amt;
      }
    }

    const revenue = revenueOffline + revenueOnline;
    return {
      range: {
        from: from.toISOString().slice(0, 10),
        to: to.toISOString().slice(0, 10),
      },
      revenue,
      revenueOffline,
      revenueOnline,
      expenses,
      profit: revenue - expenses,
      cashNet: cashDebit - cashCredit,
      entryCount: entries.length,
    };
  }

  async cashflow(tenantId: string, days = 14) {
    const to = new Date();
    const from = new Date(to.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
    const entries = await this.prisma.ledgerEntry.findMany({
      where: {
        tenantId,
        accountCode: '1000-cash',
        occurredAt: { gte: from, lte: to },
      },
    });

    const byDay = new Map<string, { inflow: number; outflow: number }>();
    for (let i = 0; i < days; i++) {
      const d = new Date(from.getTime() + i * 24 * 60 * 60 * 1000);
      byDay.set(d.toISOString().slice(0, 10), { inflow: 0, outflow: 0 });
    }
    for (const e of entries) {
      const key = e.occurredAt.toISOString().slice(0, 10);
      const row = byDay.get(key) ?? { inflow: 0, outflow: 0 };
      const amt = Number(e.amount);
      if (e.direction === 'debit') row.inflow += amt;
      else row.outflow += amt;
      byDay.set(key, row);
    }

    return [...byDay.entries()].map(([date, v]) => ({
      date,
      inflow: v.inflow,
      outflow: v.outflow,
      net: v.inflow - v.outflow,
    }));
  }

  async taxReportStub(tenantId: string, fromStr?: string, toStr?: string) {
    const summary = await this.summary(tenantId, fromStr, toStr);
    // Placeholder GST-like estimate (3% jewellery demo)
    const taxable = summary.revenue;
    const estimatedGst = Math.round(taxable * 0.03);
    return {
      ...summary,
      regime: 'GST-demo',
      taxableSupply: taxable,
      estimatedOutputTax: estimatedGst,
      note: 'Stub tax report — replace with full GST engine in later phase',
    };
  }
}
