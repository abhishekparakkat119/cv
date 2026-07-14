import { describe, expect, it } from 'vitest';

describe('inventory ageing buckets', () => {
  it('classifies days into 0-30 / 31-60 / 61-90 / 90+', () => {
    const classify = (days: number) => {
      if (days <= 30) return '0-30';
      if (days <= 60) return '31-60';
      if (days <= 90) return '61-90';
      return '90+';
    };
    expect(classify(10)).toBe('0-30');
    expect(classify(45)).toBe('31-60');
    expect(classify(75)).toBe('61-90');
    expect(classify(120)).toBe('90+');
  });
});
