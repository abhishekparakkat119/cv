import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class CommunicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(input: {
    tenantId: string;
    actorUserId: string;
    customerId: string;
    channel: 'whatsapp' | 'call' | 'email' | 'chat' | 'note' | 'sms';
    direction: 'inbound' | 'outbound' | 'internal';
    subject?: string;
    body?: string;
    occurredAt?: string;
    metadata?: Record<string, unknown>;
  }) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: input.customerId, tenantId: input.tenantId, deletedAt: null },
    });
    if (!customer) throw new NotFoundError('Customer not found');
    if (!input.body?.trim() && !input.subject?.trim()) {
      throw new ValidationError('subject or body is required');
    }

    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();

    const [communication] = await this.prisma.$transaction([
      this.prisma.communication.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          channel: input.channel,
          direction: input.direction,
          subject: input.subject,
          body: input.body,
          occurredAt,
          metadata: input.metadata as Prisma.InputJsonValue | undefined,
        },
      }),
      this.prisma.customer.update({
        where: { id: input.customerId },
        data: { lastCommunicationAt: occurredAt },
      }),
    ]);

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'crm.communication.created',
      entityType: 'communication',
      entityId: communication.id,
      after: communication,
    });

    return communication;
  }
}
