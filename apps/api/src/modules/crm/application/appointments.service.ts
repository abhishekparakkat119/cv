import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(tenantId: string, from?: string, to?: string) {
    return this.prisma.appointment.findMany({
      where: {
        tenantId,
        ...(from || to
          ? {
              startsAt: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { startsAt: 'asc' },
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, mobile: true },
        },
        lead: { select: { id: true, title: true, stage: true } },
        location: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async create(input: {
    tenantId: string;
    actorUserId: string;
    customerId?: string;
    leadId?: string;
    locationId?: string;
    startsAt: string;
    endsAt: string;
    channel?: string;
    notes?: string;
  }) {
    const startsAt = new Date(input.startsAt);
    const endsAt = new Date(input.endsAt);
    if (!(startsAt < endsAt)) {
      throw new ValidationError('startsAt must be before endsAt');
    }

    const appointment = await this.prisma.appointment.create({
      data: {
        tenantId: input.tenantId,
        customerId: input.customerId,
        leadId: input.leadId,
        locationId: input.locationId,
        startsAt,
        endsAt,
        channel: input.channel,
        notes: input.notes,
      },
    });

    if (input.leadId) {
      await this.prisma.lead.updateMany({
        where: { id: input.leadId, tenantId: input.tenantId },
        data: { stage: 'appointment' },
      });
    }

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'crm.appointment.created',
      entityType: 'appointment',
      entityId: appointment.id,
      after: appointment,
    });

    return appointment;
  }

  async updateStatus(
    tenantId: string,
    id: string,
    actorUserId: string,
    status: 'scheduled' | 'completed' | 'no_show' | 'cancelled',
  ) {
    const before = await this.prisma.appointment.findFirst({
      where: { id, tenantId },
    });
    if (!before) throw new NotFoundError('Appointment not found');
    const appointment = await this.prisma.appointment.update({
      where: { id },
      data: { status },
    });
    await this.audit.record({
      tenantId,
      actorUserId,
      action: 'crm.appointment.status_changed',
      entityType: 'appointment',
      entityId: id,
      before,
      after: appointment,
    });
    return appointment;
  }
}
