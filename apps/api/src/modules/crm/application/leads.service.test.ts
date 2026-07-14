import { describe, expect, it } from 'vitest';
import { LEAD_STAGES } from '@parakkat/domain';

describe('CRM lead stages', () => {
  it('includes full pipeline', () => {
    expect(LEAD_STAGES).toEqual([
      'new',
      'contacted',
      'qualified',
      'appointment',
      'won',
      'lost',
    ]);
  });
});
