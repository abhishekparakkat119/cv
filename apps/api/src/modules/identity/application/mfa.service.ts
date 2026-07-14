import { Injectable } from '@nestjs/common';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { NotFoundError, UnauthorizedError, ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class MfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async setupTotp(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError('User not found');

    const secret = authenticator.generateSecret();
    const issuer = process.env.MFA_ISSUER ?? 'Parakkat OS';
    const otpauth = authenticator.keyuri(user.email, issuer, secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpauth);

    await this.prisma.mfaDevice.create({
      data: {
        userId,
        method: 'TOTP',
        secretEnc: secret, // TODO(phase-hardening): encrypt at rest with FIELD_ENCRYPTION_KEY
        label: 'Authenticator',
      },
    });

    return { secret, otpauth, qrCodeDataUrl };
  }

  async confirmSetup(userId: string, code: string) {
    const device = await this.prisma.mfaDevice.findFirst({
      where: { userId, method: 'TOTP', verifiedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!device) throw new NotFoundError('No pending MFA device');

    const valid = authenticator.verify({ token: code, secret: device.secretEnc });
    if (!valid) throw new ValidationError('Invalid MFA code');

    await this.prisma.$transaction([
      this.prisma.mfaDevice.update({
        where: { id: device.id },
        data: { verifiedAt: new Date(), lastUsedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { mfaEnabled: true },
      }),
    ]);

    await this.audit.record({
      actorUserId: userId,
      action: 'security.mfa.enabled',
      entityType: 'user',
      entityId: userId,
    });

    return { mfaEnabled: true };
  }

  async verifyTotp(userId: string, code: string): Promise<boolean> {
    const device = await this.prisma.mfaDevice.findFirst({
      where: { userId, method: 'TOTP', verifiedAt: { not: null } },
      orderBy: { createdAt: 'desc' },
    });
    if (!device) throw new UnauthorizedError('MFA not configured');
    const valid = authenticator.verify({ token: code, secret: device.secretEnc });
    if (valid) {
      await this.prisma.mfaDevice.update({
        where: { id: device.id },
        data: { lastUsedAt: new Date() },
      });
    }
    return valid;
  }

  async disable(userId: string, code: string) {
    const valid = await this.verifyTotp(userId, code);
    if (!valid) throw new ValidationError('Invalid MFA code');
    await this.prisma.$transaction([
      this.prisma.mfaDevice.deleteMany({ where: { userId } }),
      this.prisma.user.update({
        where: { id: userId },
        data: { mfaEnabled: false },
      }),
    ]);
    await this.audit.record({
      actorUserId: userId,
      action: 'security.mfa.disabled',
      entityType: 'user',
      entityId: userId,
    });
    return { mfaEnabled: false };
  }
}
