import { describe, expect, it } from 'vitest';
import { roleRequiresMfa } from '@parakkat/domain';
import { AuthGuard } from '../../../shared/guards/auth.guard';

describe('Phase 1 identity invariants', () => {
  it('requires MFA for privileged roles', () => {
    expect(roleRequiresMfa('super_admin')).toBe(true);
    expect(roleRequiresMfa('salesperson')).toBe(false);
  });

  it('exports AuthGuard', () => {
    expect(AuthGuard).toBeDefined();
  });
});
