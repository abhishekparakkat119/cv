import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class FootfallService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async upsert(input: {
    tenantId: string;
    actorUserId: string;
    locationId: string;
    date: string;
    count: number;
    source?: string;
  }) {
    if (!Number.isFinite(input.count) || input.count < 0) {
      throw new ValidationError('count must be >= 0');
    }
    const location = await this.prisma.location.findFirst({
      where: { id: input.locationId, tenantId: input.tenantId, deletedAt: null },
    });
    if (!location) throw new NotFoundError('Location not found');

    const date = new Date(input.date);
    const snapshot = await this.prisma.footfallSnapshot.upsert({
      where: {
        tenantId_locationId_date: {
          tenantId: input.tenantId,
          locationId: input.locationId,
          date,
        },
      },
      update: {
        count: input.count,
        source: input.source ?? 'manual',
      },
      create: {
        tenantId: input.tenantId,
        locationId: input.locationId,
        date,
        count: input.count,
        source: input.source ?? 'manual',
      },
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'retail.footfall.upserted',
      entityType: 'footfall_snapshot',
      entityId: snapshot.id,
      after: snapshot,
    });

    return snapshot;
  }

  async list(tenantId: string, locationId?: string) {
    return this.prisma.footfallSnapshot.findMany({
      where: {
        tenantId,
        ...(locationId ? { locationId } : {}),
      },
      orderBy: { date: 'desc' },
      take: 90,
      include: {
        location: { select: { id: true, code: true, name: true } },
      },
    });
  }
}
