import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import { decryptField, encryptField } from '../../../shared/crypto/field-crypto';

export type MarketingPlatform = 'meta' | 'google';

type CredPayload = {
  accessToken: string;
  accountId: string;
  mode: 'demo' | 'live';
  pixelId?: string;
  conversionActionId?: string;
};

@Injectable()
export class MarketingConnectService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private providerKey(platform: MarketingPlatform) {
    return platform === 'meta' ? 'meta_ads' : 'google_ads';
  }

  async getStatus(tenantId: string) {
    const [meta, google] = await Promise.all([
      this.prisma.integrationCredential.findUnique({
        where: {
          tenantId_provider: { tenantId, provider: this.providerKey('meta') },
        },
      }),
      this.prisma.integrationCredential.findUnique({
        where: {
          tenantId_provider: { tenantId, provider: this.providerKey('google') },
        },
      }),
    ]);
    return {
      meta: summarize(meta),
      google: summarize(google),
      ga4: { connected: Boolean(google), note: 'GA4 uses Google credential in Phase 8 demo' },
      merchantCenter: {
        connected: Boolean(google),
        note: 'Merchant Center feed export stub uses Google credential',
      },
    };
  }

  async connect(input: {
    tenantId: string;
    actorUserId: string;
    platform: MarketingPlatform;
    accessToken: string;
    accountId: string;
    mode?: 'demo' | 'live';
    pixelId?: string;
    conversionActionId?: string;
  }) {
    if (!['meta', 'google'].includes(input.platform)) {
      throw new ValidationError('platform must be meta or google');
    }
    if (!input.accessToken?.trim() || !input.accountId?.trim()) {
      throw new ValidationError('accessToken and accountId are required');
    }
    const mode =
      input.mode ??
      (input.accessToken.trim().toLowerCase() === 'demo' ? 'demo' : 'live');
    const payload: CredPayload = {
      accessToken: input.accessToken.trim(),
      accountId: input.accountId.trim(),
      mode,
      pixelId: input.pixelId,
      conversionActionId: input.conversionActionId,
    };
    const { ciphertext, keyId } = encryptField(JSON.stringify(payload));
    const ciphertextBytes = new Uint8Array(ciphertext);
    const provider = this.providerKey(input.platform);
    const metadata: Prisma.InputJsonValue = {
      accountId: payload.accountId,
      mode,
      pixelId: payload.pixelId ?? null,
      conversionActionId: payload.conversionActionId ?? null,
      lastValidatedAt: new Date().toISOString(),
    };

    const cred = await this.prisma.integrationCredential.upsert({
      where: { tenantId_provider: { tenantId: input.tenantId, provider } },
      update: {
        authType: 'oauth_token',
        ciphertext: ciphertextBytes,
        keyId,
        status: 'active',
        metadata,
      },
      create: {
        tenantId: input.tenantId,
        provider,
        authType: 'oauth_token',
        ciphertext: ciphertextBytes,
        keyId,
        status: 'active',
        metadata,
      },
    });

    await this.prisma.adAccount.upsert({
      where: {
        tenantId_platform_externalId: {
          tenantId: input.tenantId,
          platform: input.platform,
          externalId: payload.accountId,
        },
      },
      update: {
        name: `${input.platform} ${payload.accountId}`,
        status: 'active',
        metadata: { mode },
      },
      create: {
        tenantId: input.tenantId,
        platform: input.platform,
        externalId: payload.accountId,
        name: `${input.platform} ${payload.accountId}`,
        status: 'active',
        metadata: { mode },
      },
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: `marketing.${input.platform}.connected`,
      entityType: 'integration_credential',
      entityId: cred.id,
      after: { platform: input.platform, accountId: payload.accountId, mode },
    });

    return this.getStatus(input.tenantId);
  }

  async loadPayload(tenantId: string, platform: MarketingPlatform): Promise<CredPayload> {
    const cred = await this.prisma.integrationCredential.findUnique({
      where: {
        tenantId_provider: { tenantId, provider: this.providerKey(platform) },
      },
    });
    if (!cred || cred.status !== 'active') {
      throw new NotFoundError(`${platform} is not connected`);
    }
    return JSON.parse(decryptField(Buffer.from(cred.ciphertext))) as CredPayload;
  }
}

function summarize(
  cred: { status: string; metadata: unknown; updatedAt: Date } | null,
) {
  if (!cred) return { connected: false };
  const meta = (cred.metadata ?? {}) as Record<string, unknown>;
  return {
    connected: true,
    status: cred.status,
    accountId: meta.accountId ?? null,
    mode: meta.mode ?? 'demo',
    updatedAt: cred.updatedAt,
  };
}
