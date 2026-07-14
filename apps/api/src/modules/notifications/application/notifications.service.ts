import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import {
  buildProviderRegistry,
  type NotificationChannel,
} from './providers';

const CHANNELS = new Set(['email', 'whatsapp', 'sms', 'push', 'slack']);

@Injectable()
export class NotificationsService {
  private readonly providers = buildProviderRegistry();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listChannels() {
    return [...CHANNELS];
  }

  async listTemplates(tenantId: string, channel?: string) {
    return this.prisma.notificationTemplate.findMany({
      where: { tenantId, ...(channel ? { channel } : {}) },
      orderBy: [{ channel: 'asc' }, { code: 'asc' }],
    });
  }

  async createTemplate(input: {
    tenantId: string;
    actorUserId: string;
    channel: string;
    code: string;
    locale?: string;
    subject?: string;
    body: string;
  }) {
    if (!CHANNELS.has(input.channel)) {
      throw new ValidationError('Invalid notification channel');
    }
    if (!input.code?.trim() || !input.body?.trim()) {
      throw new ValidationError('code and body are required');
    }
    const template = await this.prisma.notificationTemplate.create({
      data: {
        tenantId: input.tenantId,
        channel: input.channel,
        code: input.code.trim(),
        locale: input.locale ?? 'en-IN',
        subject: input.subject,
        body: input.body,
      },
    });
    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'notifications.template.created',
      entityType: 'notification_template',
      entityId: template.id,
      after: template,
    });
    return template;
  }

  async listDispatches(tenantId: string) {
    return this.prisma.notificationDispatch.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { template: { select: { id: true, code: true, channel: true } } },
    });
  }

  async send(input: {
    tenantId: string;
    actorUserId?: string;
    channel: string;
    to: string;
    templateCode?: string;
    subject?: string;
    body?: string;
    vars?: Record<string, string>;
    metadata?: Record<string, unknown>;
  }) {
    if (!CHANNELS.has(input.channel)) {
      throw new ValidationError('Invalid notification channel');
    }
    if (!input.to?.trim()) throw new ValidationError('to is required');

    let templateId: string | undefined;
    let subject = input.subject;
    let body = input.body;

    if (input.templateCode) {
      const template = await this.prisma.notificationTemplate.findFirst({
        where: {
          tenantId: input.tenantId,
          channel: input.channel,
          code: input.templateCode,
        },
      });
      if (!template) throw new NotFoundError('Template not found');
      templateId = template.id;
      subject = subject ?? template.subject ?? undefined;
      body = body ?? template.body;
    }
    if (!body?.trim()) throw new ValidationError('body or templateCode is required');

    const rendered = {
      subject: subject ? renderTemplate(subject, input.vars ?? {}) : undefined,
      body: renderTemplate(body, input.vars ?? {}),
    };

    const dispatch = await this.prisma.notificationDispatch.create({
      data: {
        tenantId: input.tenantId,
        channel: input.channel,
        toAddress: input.to.trim(),
        templateId,
        subject: rendered.subject,
        body: rendered.body,
        status: 'queued',
        metadata: input.metadata as Prisma.InputJsonValue | undefined,
      },
    });

    const provider = this.providers[input.channel as NotificationChannel];
    const result = await provider.send({
      tenantId: input.tenantId,
      channel: input.channel as NotificationChannel,
      to: input.to.trim(),
      subject: rendered.subject,
      body: rendered.body,
      metadata: input.metadata,
    });

    const updated = await this.prisma.notificationDispatch.update({
      where: { id: dispatch.id },
      data: {
        status: result.status,
        provider: result.provider,
        providerMessageId: result.providerMessageId,
        error: result.error,
        sentAt: result.status === 'sent' ? new Date() : null,
      },
    });

    if (input.actorUserId) {
      await this.audit.record({
        tenantId: input.tenantId,
        actorUserId: input.actorUserId,
        action: 'notifications.sent',
        entityType: 'notification_dispatch',
        entityId: updated.id,
        after: { channel: updated.channel, status: updated.status, to: updated.toAddress },
      });
    }

    return updated;
  }
}

export function renderTemplate(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? '');
}
