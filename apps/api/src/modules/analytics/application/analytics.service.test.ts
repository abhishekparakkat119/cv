import { describe, expect, it } from 'vitest';
import { KPI_METRICS } from '@parakkat/domain';

describe('KPI metrics catalog', () => {
  it('includes executive dashboard metrics', () => {
    expect(KPI_METRICS).toContain('revenue');
    expect(KPI_METRICS).toContain('roas');
    expect(KPI_METRICS).toContain('mer');
    expect(KPI_METRICS).toContain('footfall');
    expect(KPI_METRICS).toContain('conversion_rate');
  });
});
