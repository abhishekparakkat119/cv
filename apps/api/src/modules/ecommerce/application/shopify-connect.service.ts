import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import { decryptField, encryptField } from '../../../shared/crypto/field-crypto';

export type ShopifyCredentialPayload = {
  accessToken: string;
  webhookSecret: string;
  shopDomain: string;
  mode: 'demo' | 'live';
};

@Injectable()
export class ShopifyConnectService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getStatus(tenantId: string) {
    const cred = await this.prisma.integrationCredential.findUnique({
      where: { tenantId_provider: { tenantId, provider: 'shopify' } },
    });
    if (!cred) {
      return { connected: false, provider: 'shopify' as const };
    }
    const meta = (cred.metadata ?? {}) as Record<string, unknown>;
    return {
      connected: true,
      provider: 'shopify' as const,
      status: cred.status,
      shopDomain: meta.shopDomain ?? null,
      mode: meta.mode ?? 'demo',
      lastValidatedAt: meta.lastValidatedAt ?? null,
      updatedAt: cred.updatedAt,
    };
  }

  async connect(input: {
    tenantId: string;
    actorUserId: string;
    shopDomain: string;
    accessToken: string;
    webhookSecret: string;
    mode?: 'demo' | 'live';
  }) {
    const shopDomain = normalizeShopDomain(input.shopDomain);
    if (!shopDomain) throw new ValidationError('shopDomain is required');
    if (!input.accessToken?.trim()) {
      throw new ValidationError('accessToken is required');
    }
    if (!input.webhookSecret?.trim()) {
      throw new ValidationError('webhookSecret is required');
    }

    const mode =
      input.mode ??
      (input.accessToken.trim().toLowerCase() === 'demo' ? 'demo' : 'live');

    const payload: ShopifyCredentialPayload = {
      accessToken: input.accessToken.trim(),
      webhookSecret: input.webhookSecret.trim(),
      shopDomain,
      mode,
    };
    const { ciphertext, keyId } = encryptField(JSON.stringify(payload));
    const ciphertextBytes = new Uint8Array(ciphertext);
    const metadata: Prisma.InputJsonValue = {
      shopDomain,
      mode,
      lastValidatedAt: new Date().toISOString(),
    };

    const cred = await this.prisma.integrationCredential.upsert({
      where: {
        tenantId_provider: { tenantId: input.tenantId, provider: 'shopify' },
      },
      update: {
        authType: 'admin_token',
        ciphertext: ciphertextBytes,
        keyId,
        status: 'active',
        metadata,
      },
      create: {
        tenantId: input.tenantId,
        provider: 'shopify',
        authType: 'admin_token',
        ciphertext: ciphertextBytes,
        keyId,
        status: 'active',
        metadata,
      },
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'ecommerce.shopify.connected',
      entityType: 'integration_credential',
      entityId: cred.id,
      after: { shopDomain, mode, status: 'active' },
    });

    return this.getStatus(input.tenantId);
  }

  async loadPayload(tenantId: string): Promise<ShopifyCredentialPayload> {
    const cred = await this.prisma.integrationCredential.findUnique({
      where: { tenantId_provider: { tenantId, provider: 'shopify' } },
    });
    if (!cred || cred.status !== 'active') {
      throw new NotFoundError('Shopify is not connected for this tenant');
    }
    return JSON.parse(decryptField(Buffer.from(cred.ciphertext))) as ShopifyCredentialPayload;
  }

  async findTenantByShopDomain(shopDomain: string): Promise<string | null> {
    const normalized = normalizeShopDomain(shopDomain);
    const rows = await this.prisma.integrationCredential.findMany({
      where: { provider: 'shopify', status: 'active' },
    });
    for (const row of rows) {
      const meta = (row.metadata ?? {}) as Record<string, unknown>;
      if (normalizeShopDomain(String(meta.shopDomain ?? '')) === normalized) {
        return row.tenantId;
      }
    }
    return null;
  }
}

export function normalizeShopDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
}
