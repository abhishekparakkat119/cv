import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class StoreVisitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(input: {
    tenantId: string;
    actorUserId: string;
    locationId: string;
    customerId?: string;
    salespersonId?: string;
    visitedAt?: string;
    purpose?: string;
    converted?: boolean;
    notes?: string;
  }) {
    if (!input.locationId) throw new ValidationError('locationId is required');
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

    const visit = await this.prisma.storeVisit.create({
      data: {
        tenantId: input.tenantId,
        locationId: input.locationId,
        customerId: input.customerId,
        salespersonId: input.salespersonId ?? input.actorUserId,
        visitedAt: input.visitedAt ? new Date(input.visitedAt) : new Date(),
        purpose: input.purpose,
        converted: input.converted ?? false,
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
      action: 'crm.store_visit.created',
      entityType: 'store_visit',
      entityId: visit.id,
      after: visit,
    });

    return visit;
  }

  async list(tenantId: string, locationId?: string) {
    return this.prisma.storeVisit.findMany({
      where: {
        tenantId,
        ...(locationId ? { locationId } : {}),
      },
      orderBy: { visitedAt: 'desc' },
      take: 100,
      include: {
        location: { select: { id: true, code: true, name: true } },
        customer: {
          select: { id: true, firstName: true, lastName: true, mobile: true },
        },
        salesperson: { select: { id: true, name: true } },
      },
    });
  }
}
