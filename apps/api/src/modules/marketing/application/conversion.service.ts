import { Injectable } from '@nestjs/common';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { MarketingConnectService } from './marketing-connect.service';

/** Offline conversion emitters — console adapters for staging; live APIs later. */
@Injectable()
export class ConversionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connect: MarketingConnectService,
  ) {}

  async list(tenantId: string) {
    const rows = await this.prisma.conversionEvent.findMany({
      where: { tenantId },
      orderBy: { occurredAt: 'desc' },
      take: 100,
    });
    return rows.map((r) => ({
      ...r,
      value: r.value?.toString() ?? null,
    }));
  }

  async emitOfflinePurchase(input: {
    tenantId: string;
    customerId?: string;
    invoiceId?: string;
    orderId?: string;
    value: bigint;
    occurredAt: Date;
    email?: string | null;
    mobile?: string | null;
  }) {
    const events = [];
    for (const platform of ['meta_capi', 'google_oci'] as const) {
      const source = platform === 'meta_capi' ? 'meta' : 'google';
      let mode = 'demo';
      try {
        const cred = await this.connect.loadPayload(input.tenantId, source);
        mode = cred.mode;
      } catch {
        // still emit internal demo event
      }

      const providerMessageId = `${platform}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      // eslint-disable-next-line no-console
      console.log(
        JSON.stringify({
          emitter: platform,
          mode,
          tenantId: input.tenantId,
          invoiceId: input.invoiceId,
          orderId: input.orderId,
          value: input.value.toString(),
          providerMessageId,
        }),
      );

      const row = await this.prisma.conversionEvent.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          invoiceId: input.invoiceId,
          orderId: input.orderId,
          eventName: 'Purchase',
          value: input.value,
          currency: 'INR',
          platform,
          status: 'sent',
          providerMessageId,
          occurredAt: input.occurredAt,
          payload: {
            email: input.email,
            mobile: input.mobile,
            mode,
          } as Prisma.InputJsonValue,
        },
      });
      events.push({ ...row, value: row.value?.toString() ?? null });
    }

    // Attribute revenue to top meta campaign for the day (demo last-click)
    await this.attributeToTopCampaign(
      input.tenantId,
      input.value,
      input.occurredAt,
    );

    return events;
  }

  private async attributeToTopCampaign(
    tenantId: string,
    value: bigint,
    occurredAt: Date,
  ) {
    const day = new Date(
      Date.UTC(
        occurredAt.getUTCFullYear(),
        occurredAt.getUTCMonth(),
        occurredAt.getUTCDate(),
      ),
    );
    const campaign = await this.prisma.campaign.findFirst({
      where: { tenantId, status: 'active' },
      include: { adAccount: true },
      orderBy: { updatedAt: 'desc' },
    });
    if (!campaign) return;
    const stat = await this.prisma.campaignDailyStat.findUnique({
      where: { campaignId_date: { campaignId: campaign.id, date: day } },
    });
    if (stat) {
      await this.prisma.campaignDailyStat.update({
        where: { id: stat.id },
        data: {
          conversions: { increment: 1n },
          revenueAttributed: { increment: value },
        },
      });
    } else {
      await this.prisma.campaignDailyStat.create({
        data: {
          tenantId,
          campaignId: campaign.id,
          date: day,
          spend: 0n,
          impressions: 0n,
          clicks: 0n,
          conversions: 1n,
          revenueAttributed: value,
        },
      });
    }
  }
}
