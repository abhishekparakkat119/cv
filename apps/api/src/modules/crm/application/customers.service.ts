import { Injectable } from '@nestjs/common';
import { Prisma } from '@parakkat/database';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '@parakkat/domain';
import { normalizeEmail, normalizePhone } from '@parakkat/utils';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import { CustomerSearchService } from '../infrastructure/customer-search.service';

export type CreateCustomerInput = {
  tenantId: string;
  actorUserId: string;
  firstName?: string;
  lastName?: string;
  mobile?: string;
  email?: string;
  address?: Record<string, unknown>;
  salespersonId?: string;
  executiveId?: string;
  locationId?: string;
  notes?: string;
  loyaltyPoints?: number;
  consentWhatsapp?: boolean;
  consentSms?: boolean;
  consentEmail?: boolean;
  consentCall?: boolean;
};

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly search: CustomerSearchService,
  ) {}

  async list(tenantId: string, opts: { q?: string; cursor?: string; limit?: number }) {
    const limit = Math.min(opts.limit ?? 25, 100);
    let idsFromSearch: string[] | null = null;

    if (opts.q?.trim() && this.search.isReady()) {
      idsFromSearch = await this.search.search(tenantId, opts.q.trim(), limit);
    }

    const where: Prisma.CustomerWhereInput = {
      tenantId,
      deletedAt: null,
      ...(idsFromSearch
        ? { id: { in: idsFromSearch } }
        : opts.q?.trim()
          ? {
              OR: [
                { firstName: { contains: opts.q, mode: 'insensitive' } },
                { lastName: { contains: opts.q, mode: 'insensitive' } },
                { mobile: { contains: opts.q } },
                { email: { contains: opts.q, mode: 'insensitive' } },
              ],
            }
          : {}),
    };

    const rows = await this.prisma.customer.findMany({
      where,
      take: limit,
      ...(opts.cursor ? { skip: 1, cursor: { id: opts.cursor } } : {}),
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      include: {
        salesperson: { select: { id: true, name: true, email: true } },
        executive: { select: { id: true, name: true, email: true } },
        location: { select: { id: true, code: true, name: true } },
      },
    });

    return {
      items: rows.map(serializeCustomer),
      nextCursor: rows.length === limit ? rows[rows.length - 1]!.id : null,
      searchEngine: idsFromSearch ? 'meilisearch' : 'postgres',
    };
  }

  async get(tenantId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        salesperson: { select: { id: true, name: true, email: true } },
        executive: { select: { id: true, name: true, email: true } },
        location: { select: { id: true, code: true, name: true } },
        wishlistItems: { orderBy: { createdAt: 'desc' }, take: 50 },
        storeVisits: {
          orderBy: { visitedAt: 'desc' },
          take: 20,
          include: {
            location: { select: { id: true, code: true, name: true } },
            salesperson: { select: { id: true, name: true } },
          },
        },
        communications: { orderBy: { occurredAt: 'desc' }, take: 50 },
        leads: {
          where: { deletedAt: null },
          orderBy: { updatedAt: 'desc' },
          take: 20,
        },
        tasks: { orderBy: { dueAt: 'asc' }, take: 20 },
        appointments: { orderBy: { startsAt: 'desc' }, take: 20 },
      },
    });
    if (!customer) throw new NotFoundError('Customer not found');
    return {
      ...serializeCustomer(customer),
      wishlistItems: customer.wishlistItems,
      storeVisits: customer.storeVisits,
      communications: customer.communications,
      leads: customer.leads.map((lead) => ({
        ...lead,
        expectedValue:
          lead.expectedValue === null || lead.expectedValue === undefined
            ? lead.expectedValue
            : lead.expectedValue.toString(),
      })),
      tasks: customer.tasks,
      appointments: customer.appointments,
    };
  }

  async create(input: CreateCustomerInput) {
    const mobile = input.mobile?.trim()
      ? normalizePhone(input.mobile)
      : null;
    const email = input.email?.trim() ? normalizeEmail(input.email) : null;

    if (!mobile && !email) {
      throw new ValidationError('mobile or email is required');
    }

    if (mobile) {
      const existing = await this.prisma.customer.findFirst({
        where: { tenantId: input.tenantId, mobile, deletedAt: null },
      });
      if (existing) throw new ConflictError('Customer with this mobile already exists');
    }
    if (email) {
      const existing = await this.prisma.customer.findFirst({
        where: { tenantId: input.tenantId, email, deletedAt: null },
      });
      if (existing) throw new ConflictError('Customer with this email already exists');
    }

    const customer = await this.prisma.customer.create({
      data: {
        tenantId: input.tenantId,
        firstName: input.firstName,
        lastName: input.lastName,
        mobile,
        email,
        address: input.address as Prisma.InputJsonValue | undefined,
        salespersonId: input.salespersonId,
        executiveId: input.executiveId,
        locationId: input.locationId,
        notes: input.notes,
        loyaltyPoints: input.loyaltyPoints ?? 0,
        consentWhatsapp: input.consentWhatsapp ?? false,
        consentSms: input.consentSms ?? false,
        consentEmail: input.consentEmail ?? false,
        consentCall: input.consentCall ?? false,
      },
    });

    await this.search.upsertCustomer({
      id: customer.id,
      tenantId: customer.tenantId,
      firstName: customer.firstName,
      lastName: customer.lastName,
      mobile: customer.mobile,
      email: customer.email,
      notes: customer.notes,
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'crm.customer.created',
      entityType: 'customer',
      entityId: customer.id,
      after: serializeCustomer(customer),
    });

    return serializeCustomer(customer);
  }

  async update(
    tenantId: string,
    id: string,
    actorUserId: string,
    patch: Partial<CreateCustomerInput>,
  ) {
    const before = await this.prisma.customer.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!before) throw new NotFoundError('Customer not found');

    const mobile =
      patch.mobile !== undefined
        ? patch.mobile?.trim()
          ? normalizePhone(patch.mobile)
          : null
        : undefined;
    const email =
      patch.email !== undefined
        ? patch.email?.trim()
          ? normalizeEmail(patch.email)
          : null
        : undefined;

    const customer = await this.prisma.customer.update({
      where: { id },
      data: {
        firstName: patch.firstName,
        lastName: patch.lastName,
        mobile,
        email,
        address:
          patch.address !== undefined
            ? (patch.address as Prisma.InputJsonValue)
            : undefined,
        salespersonId: patch.salespersonId,
        executiveId: patch.executiveId,
        locationId: patch.locationId,
        notes: patch.notes,
        loyaltyPoints: patch.loyaltyPoints,
        consentWhatsapp: patch.consentWhatsapp,
        consentSms: patch.consentSms,
        consentEmail: patch.consentEmail,
        consentCall: patch.consentCall,
      },
    });

    await this.search.upsertCustomer({
      id: customer.id,
      tenantId: customer.tenantId,
      firstName: customer.firstName,
      lastName: customer.lastName,
      mobile: customer.mobile,
      email: customer.email,
      notes: customer.notes,
    });

    await this.audit.record({
      tenantId,
      actorUserId,
      action: 'crm.customer.updated',
      entityType: 'customer',
      entityId: id,
      before: serializeCustomer(before),
      after: serializeCustomer(customer),
    });

    return serializeCustomer(customer);
  }

  async softDelete(tenantId: string, id: string, actorUserId: string) {
    const before = await this.prisma.customer.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!before) throw new NotFoundError('Customer not found');

    const customer = await this.prisma.customer.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.search.removeCustomer(id);
    await this.audit.record({
      tenantId,
      actorUserId,
      action: 'crm.customer.deleted',
      entityType: 'customer',
      entityId: id,
      before: serializeCustomer(before),
    });
    return serializeCustomer(customer);
  }

  async timeline(tenantId: string, customerId: string) {
    await this.get(tenantId, customerId);
    const [communications, tasks, appointments, storeVisits, leads] =
      await Promise.all([
        this.prisma.communication.findMany({
          where: { tenantId, customerId },
          orderBy: { occurredAt: 'desc' },
          take: 100,
        }),
        this.prisma.task.findMany({
          where: { tenantId, customerId },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        this.prisma.appointment.findMany({
          where: { tenantId, customerId },
          orderBy: { startsAt: 'desc' },
          take: 50,
        }),
        this.prisma.storeVisit.findMany({
          where: { tenantId, customerId },
          orderBy: { visitedAt: 'desc' },
          take: 50,
          include: { location: { select: { code: true, name: true } } },
        }),
        this.prisma.lead.findMany({
          where: { tenantId, customerId, deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
      ]);

    const events = [
      ...communications.map((c) => ({
        type: 'communication' as const,
        at: c.occurredAt,
        data: c,
      })),
      ...tasks.map((t) => ({
        type: 'task' as const,
        at: t.createdAt,
        data: t,
      })),
      ...appointments.map((a) => ({
        type: 'appointment' as const,
        at: a.startsAt,
        data: a,
      })),
      ...storeVisits.map((v) => ({
        type: 'store_visit' as const,
        at: v.visitedAt,
        data: v,
      })),
      ...leads.map((l) => ({
        type: 'lead' as const,
        at: l.createdAt,
        data: l,
      })),
    ].sort((a, b) => b.at.getTime() - a.at.getTime());

    return { customerId, events };
  }
}

function serializeCustomer<T extends { lifetimeValue: bigint }>(customer: T) {
  return {
    ...customer,
    lifetimeValue: customer.lifetimeValue.toString(),
  };
}
