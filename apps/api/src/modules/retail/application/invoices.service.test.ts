import { describe, expect, it } from 'vitest';

describe('retail invoice math', () => {
  it('computes line total as qty*unit - discount + tax', () => {
    const qty = 2n;
    const unit = 15000000n;
    const discount = 500000n;
    const tax = 450000n;
    expect(unit * qty - discount + tax).toBe(29950000n);
  });
});
