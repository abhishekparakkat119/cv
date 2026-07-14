import { describe, expect, it } from 'vitest';

describe('marketing ROAS', () => {
  it('computes ROAS as revenue/spend', () => {
    const spend = 10_000_000;
    const revenue = 45_000_000;
    expect(Number((revenue / spend).toFixed(2))).toBe(4.5);
  });
});
