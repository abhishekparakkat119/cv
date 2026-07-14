import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class WalkInsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    tenantId: string,
    opts: { locationId?: string; from?: string; to?: string } = {},
  ) {
    return this.prisma.walkIn.findMany({
      where: {
        tenantId,
        ...(opts.locationId ? { locationId: opts.locationId } : {}),
        ...(opts.from || opts.to
          ? {
              arrivedAt: {
                ...(opts.from ? { gte: new Date(opts.from) } : {}),
                ...(opts.to ? { lte: new Date(opts.to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { arrivedAt: 'desc' },
      take: 200,
      include: {
        location: { select: { id: true, code: true, name: true } },
        customer: {
          select: { id: true, firstName: true, lastName: true, mobile: true },
        },
        salesperson: { select: { id: true, name: true } },
      },
    });
  }

  async create(input: {
    tenantId: string;
    actorUserId: string;
    locationId: string;
    customerId?: string;
    salespersonId?: string;
    arrivedAt?: string;
    purpose?: string;
    notes?: string;
  }) {
    const location = await this.prisma.location.findFirst({
      where: { id: input.locationId, tenantId: input.tenantId, deletedAt: null },
    });
    if (!location) throw new NotFoundError('Location not found');

    if (input.customerId) {
      const customer = await this.prisma.customer.findFirst({
        where: {
          id: input.customerId,
          tenantId: input.tenantId,
          deletedAt: null,
        },
      });
      if (!customer) throw new NotFoundError('Customer not found');
    }

    const walkIn = await this.prisma.walkIn.create({
      data: {
        tenantId: input.tenantId,
        locationId: input.locationId,
        customerId: input.customerId,
        salespersonId: input.salespersonId ?? input.actorUserId,
        arrivedAt: input.arrivedAt ? new Date(input.arrivedAt) : new Date(),
        purpose: input.purpose,
        notes: input.notes,
      },
      include: {
        location: { select: { id: true, code: true, name: true } },
        customer: {
          select: { id: true, firstName: true, lastName: true, mobile: true },
        },
      },
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'retail.walkin.created',
      entityType: 'walk_in',
      entityId: walkIn.id,
      after: walkIn,
    });

    return walkIn;
  }
}
