import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class TargetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(tenantId: string, periodType?: 'daily' | 'monthly') {
    const rows = await this.prisma.salesTarget.findMany({
      where: {
        tenantId,
        ...(periodType ? { periodType } : {}),
      },
      orderBy: { periodStart: 'desc' },
      include: {
        location: { select: { id: true, code: true, name: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });
    return rows.map((r) => ({
      ...r,
      targetAmount: r.targetAmount.toString(),
    }));
  }

  async upsert(input: {
    tenantId: string;
    actorUserId: string;
    locationId?: string;
    userId?: string;
    periodType: 'daily' | 'monthly';
    periodStart: string;
    targetAmount: number | string;
  }) {
    if (!['daily', 'monthly'].includes(input.periodType)) {
      throw new ValidationError('periodType must be daily or monthly');
    }
    const amount = BigInt(input.targetAmount);
    if (amount <= 0n) throw new ValidationError('targetAmount must be > 0');

    if (input.locationId) {
      const location = await this.prisma.location.findFirst({
        where: {
          id: input.locationId,
          tenantId: input.tenantId,
          deletedAt: null,
        },
      });
      if (!location) throw new NotFoundError('Location not found');
    }

    const periodStart = new Date(input.periodStart);
    const existing = await this.prisma.salesTarget.findFirst({
      where: {
        tenantId: input.tenantId,
        locationId: input.locationId ?? null,
        userId: input.userId ?? null,
        periodType: input.periodType,
        periodStart,
      },
    });

    const target = existing
      ? await this.prisma.salesTarget.update({
          where: { id: existing.id },
          data: { targetAmount: amount },
        })
      : await this.prisma.salesTarget.create({
          data: {
            tenantId: input.tenantId,
            locationId: input.locationId,
            userId: input.userId,
            periodType: input.periodType,
            periodStart,
            targetAmount: amount,
          },
        });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'retail.target.upserted',
      entityType: 'sales_target',
      entityId: target.id,
      after: { ...target, targetAmount: target.targetAmount.toString() },
    });

    return { ...target, targetAmount: target.targetAmount.toString() };
  }
}
