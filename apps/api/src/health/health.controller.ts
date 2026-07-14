import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../shared/decorators/auth.decorators';
import { PrismaService } from '../shared/prisma/prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      service: 'parakkat-os-api',
      phase: '7-notifications-automation',
      timestamp: new Date().toISOString(),
    };
  }
}
