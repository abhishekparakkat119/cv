import { Injectable } from '@nestjs/common';
import { LEAD_STAGES, NotFoundError, ValidationError, type LeadStage } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async pipeline(tenantId: string) {
    const leads = await this.prisma.lead.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: [{ stage: 'asc' }, { updatedAt: 'desc' }],
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            mobile: true,
            email: true,
          },
        },
        owner: { select: { id: true, name: true, email: true } },
        location: { select: { id: true, code: true, name: true } },
      },
    });

    const columns = Object.fromEntries(
      LEAD_STAGES.map((stage) => [stage, [] as typeof leads]),
    ) as Record<LeadStage, typeof leads>;

    for (const lead of leads) {
      columns[lead.stage as LeadStage].push(lead);
    }

    return {
      stages: LEAD_STAGES,
      columns: Object.fromEntries(
        Object.entries(columns).map(([stage, items]) => [
          stage,
          items.map(serializeLead),
        ]),
      ),
      total: leads.length,
    };
  }

  async list(tenantId: string, stage?: LeadStage) {
    const leads = await this.prisma.lead.findMany({
      where: {
        tenantId,
        deletedAt: null,
        ...(stage ? { stage } : {}),
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, mobile: true },
        },
        owner: { select: { id: true, name: true } },
      },
    });
    return leads.map(serializeLead);
  }

  async create(input: {
    tenantId: string;
    actorUserId: string;
    customerId?: string;
    title?: string;
    source?: string;
    stage?: LeadStage;
    score?: number;
    ownerId?: string;
    locationId?: string;
    expectedValue?: string | number;
    nextFollowUpAt?: string;
  }) {
    if (input.stage && !LEAD_STAGES.includes(input.stage)) {
      throw new ValidationError('Invalid lead stage');
    }
    const lead = await this.prisma.lead.create({
      data: {
        tenantId: input.tenantId,
        customerId: input.customerId,
        title: input.title,
        source: input.source,
        stage: input.stage ?? 'new',
        score: input.score,
        ownerId: input.ownerId ?? input.actorUserId,
        locationId: input.locationId,
        expectedValue:
          input.expectedValue !== undefined
            ? BigInt(input.expectedValue)
            : undefined,
        nextFollowUpAt: input.nextFollowUpAt
          ? new Date(input.nextFollowUpAt)
          : undefined,
      },
    });
    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'crm.lead.created',
      entityType: 'lead',
      entityId: lead.id,
      after: serializeLead(lead),
    });
    return serializeLead(lead);
  }

  async updateStage(
    tenantId: string,
    id: string,
    actorUserId: string,
    stage: LeadStage,
    lostReason?: string,
  ) {
    if (!LEAD_STAGES.includes(stage)) {
      throw new ValidationError('Invalid lead stage');
    }
    const before = await this.prisma.lead.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!before) throw new NotFoundError('Lead not found');

    const lead = await this.prisma.lead.update({
      where: { id },
      data: {
        stage,
        lostReason: stage === 'lost' ? lostReason ?? before.lostReason : null,
      },
    });

    await this.audit.record({
      tenantId,
      actorUserId,
      action: 'crm.lead.stage_changed',
      entityType: 'lead',
      entityId: id,
      before: serializeLead(before),
      after: serializeLead(lead),
    });

    return serializeLead(lead);
  }
}

function serializeLead<T extends { expectedValue: bigint | null }>(lead: T) {
  return {
    ...lead,
    expectedValue: lead.expectedValue?.toString() ?? null,
  };
}
