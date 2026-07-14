import {
  Controller,
  Headers,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../../../../shared/decorators/auth.decorators';
import { ShopifySyncService } from '../../application/shopify-sync.service';

@ApiTags('Ecommerce')
@Controller('ecommerce/shopify')
export class ShopifyWebhooksController {
  constructor(private readonly sync: ShopifySyncService) {}

  @Public()
  @Post('webhooks')
  async webhooks(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-shopify-topic') topic: string | undefined,
    @Headers('x-shopify-shop-domain') shopDomain: string | undefined,
    @Headers('x-shopify-hmac-sha256') hmac: string | undefined,
  ) {
    if (!topic || !shopDomain) {
      throw new UnauthorizedException('Missing Shopify webhook headers');
    }
    const rawBody =
      req.rawBody ??
      Buffer.from(
        typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}),
      );
    const payload =
      typeof req.body === 'object' && req.body
        ? (req.body as Record<string, unknown>)
        : (JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>);

    return this.sync.handleWebhook({
      shopDomain,
      topic,
      hmac,
      rawBody,
      payload,
    });
  }
}
