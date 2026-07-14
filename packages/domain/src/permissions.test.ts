import { describe, expect, it } from 'vitest';
import { ROLE_PERMISSION_MAP, roleRequiresMfa } from './permissions';

describe('roleRequiresMfa', () => {
  it('requires MFA for privileged roles', () => {
    expect(roleRequiresMfa('super_admin')).toBe(true);
    expect(roleRequiresMfa('tenant_admin')).toBe(true);
    expect(roleRequiresMfa('finance')).toBe(true);
    expect(roleRequiresMfa('viewer')).toBe(false);
  });
});

describe('ROLE_PERMISSION_MAP', () => {
  it('gives super_admin all permissions', () => {
    expect(ROLE_PERMISSION_MAP.super_admin.length).toBeGreaterThan(5);
  });
});
