import { Injectable } from '@nestjs/common';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';

/** Simple double-entry style posts: revenue credit + cash/AR debit. */
@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async postSale(input: {
    tenantId: string;
    amount: bigint;
    occurredAt: Date;
    referenceType: string;
    referenceId: string;
    memo: string;
    channel: 'offline' | 'online';
    tx?: Prisma.TransactionClient;
  }) {
    const db = input.tx ?? this.prisma;
    const existing = await db.ledgerEntry.findFirst({
      where: {
        tenantId: input.tenantId,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        accountCode: '4000-revenue',
      },
    });
    if (existing) return existing;

    const revenueAccount =
      input.channel === 'online' ? '4000-revenue-online' : '4000-revenue-offline';
    const cashAccount = '1000-cash';

    await db.ledgerEntry.createMany({
      data: [
        {
          tenantId: input.tenantId,
          accountCode: cashAccount,
          direction: 'debit',
          amount: input.amount,
          memo: input.memo,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          occurredAt: input.occurredAt,
        },
        {
          tenantId: input.tenantId,
          accountCode: revenueAccount,
          direction: 'credit',
          amount: input.amount,
          memo: input.memo,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          occurredAt: input.occurredAt,
        },
      ],
    });

    return true;
  }

  async postExpense(input: {
    tenantId: string;
    amount: bigint;
    occurredAt: Date;
    category: string;
    referenceId: string;
    memo?: string;
    tx?: Prisma.TransactionClient;
  }) {
    const db = input.tx ?? this.prisma;
    await db.ledgerEntry.createMany({
      data: [
        {
          tenantId: input.tenantId,
          accountCode: `5000-expense-${input.category}`,
          direction: 'debit',
          amount: input.amount,
          memo: input.memo ?? input.category,
          referenceType: 'expense',
          referenceId: input.referenceId,
          occurredAt: input.occurredAt,
        },
        {
          tenantId: input.tenantId,
          accountCode: '1000-cash',
          direction: 'credit',
          amount: input.amount,
          memo: input.memo ?? input.category,
          referenceType: 'expense',
          referenceId: input.referenceId,
          occurredAt: input.occurredAt,
        },
      ],
    });
  }
}
