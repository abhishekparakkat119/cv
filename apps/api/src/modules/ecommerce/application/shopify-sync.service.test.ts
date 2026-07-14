import { describe, expect, it } from 'vitest';
import { createHmac } from 'crypto';
import { shopifyHmacValid } from '../../../shared/crypto/field-crypto';

describe('shopify HMAC', () => {
  it('validates base64 sha256 digest', () => {
    const secret = 'whsec_test';
    const body = Buffer.from('{"id":1}');
    const hmac = createHmac('sha256', secret).update(body).digest('base64');
    expect(shopifyHmacValid(body, secret, hmac)).toBe(true);
    expect(shopifyHmacValid(body, secret, 'bad')).toBe(false);
  });
});
