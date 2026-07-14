import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    tenantId: string,
    opts: { status?: 'open' | 'done' | 'cancelled'; assigneeId?: string } = {},
  ) {
    return this.prisma.task.findMany({
      where: {
        tenantId,
        ...(opts.status ? { status: opts.status } : {}),
        ...(opts.assigneeId ? { assigneeId: opts.assigneeId } : {}),
      },
      orderBy: [{ status: 'asc' }, { dueAt: 'asc' }],
      include: {
        assignee: { select: { id: true, name: true } },
        customer: {
          select: { id: true, firstName: true, lastName: true, mobile: true },
        },
        lead: { select: { id: true, title: true, stage: true } },
      },
    });
  }

  async create(input: {
    tenantId: string;
    actorUserId: string;
    title: string;
    description?: string;
    dueAt?: string;
    reminderAt?: string;
    assigneeId?: string;
    customerId?: string;
    leadId?: string;
  }) {
    if (!input.title.trim()) throw new ValidationError('title is required');
    const task = await this.prisma.task.create({
      data: {
        tenantId: input.tenantId,
        title: input.title.trim(),
        description: input.description,
        dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
        reminderAt: input.reminderAt ? new Date(input.reminderAt) : undefined,
        assigneeId: input.assigneeId ?? input.actorUserId,
        customerId: input.customerId,
        leadId: input.leadId,
        createdById: input.actorUserId,
      },
    });
    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'crm.task.created',
      entityType: 'task',
      entityId: task.id,
      after: task,
    });
    return task;
  }

  async updateStatus(
    tenantId: string,
    id: string,
    actorUserId: string,
    status: 'open' | 'done' | 'cancelled',
  ) {
    const before = await this.prisma.task.findFirst({ where: { id, tenantId } });
    if (!before) throw new NotFoundError('Task not found');
    const task = await this.prisma.task.update({
      where: { id },
      data: { status },
    });
    await this.audit.record({
      tenantId,
      actorUserId,
      action: 'crm.task.status_changed',
      entityType: 'task',
      entityId: id,
      before,
      after: task,
    });
    return task;
  }
}
