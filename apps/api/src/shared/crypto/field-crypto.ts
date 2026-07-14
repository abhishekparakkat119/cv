import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'crypto';

const ALGO = 'aes-256-gcm';

function encryptionKey(): Buffer {
  const hex = process.env.FIELD_ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error('FIELD_ENCRYPTION_KEY must be a 32-byte hex string (64 chars)');
  }
  return Buffer.from(hex, 'hex');
}

/** Encrypt plaintext → iv:tag:ciphertext (hex). */
export function encryptField(plaintext: string): { ciphertext: Buffer; keyId: string } {
  const key = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: Buffer.concat([iv, tag, enc]),
    keyId: 'field-v1',
  };
}

export function decryptField(ciphertext: Buffer): string {
  const key = encryptionKey();
  const iv = ciphertext.subarray(0, 12);
  const tag = ciphertext.subarray(12, 28);
  const data = ciphertext.subarray(28);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

/** Shopify webhook HMAC (base64). */
export function shopifyHmacValid(
  rawBody: Buffer | string,
  secret: string,
  headerHmac: string | undefined,
): boolean {
  if (!headerHmac) return false;
  const digest = createHmac('sha256', secret)
    .update(rawBody)
    .digest('base64');
  const a = Buffer.from(digest);
  const b = Buffer.from(headerHmac);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
