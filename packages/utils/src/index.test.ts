import { describe, expect, it } from 'vitest';
import { normalizeEmail, normalizePhone, slugify } from './index';

describe('normalizeEmail', () => {
  it('trims and lowercases', () => {
    expect(normalizeEmail('  Abhi@ParakkatJewels.com ')).toBe('abhi@parakkatjewels.com');
  });
});

describe('normalizePhone', () => {
  it('adds +91 for 10-digit Indian numbers', () => {
    expect(normalizePhone('9876543210')).toBe('+919876543210');
  });

  it('preserves explicit country code', () => {
    expect(normalizePhone('+91 98765 43210')).toBe('+919876543210');
  });
});

describe('slugify', () => {
  it('creates url-safe slug', () => {
    expect(slugify('Parakkat Jewels')).toBe('parakkat-jewels');
  });
});
