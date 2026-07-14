export const PERMISSIONS = [
  'identity.user.read',
  'identity.user.write',
  'identity.role.read',
  'identity.role.write',
  'tenant.read',
  'tenant.write',
  'tenant.location.read',
  'tenant.location.write',
  'audit.read',
  'security.mfa.manage',
  'security.apikey.manage',
  'crm.customer.read',
  'crm.customer.write',
  'dashboard.read',
] as const;

export type PermissionCode = (typeof PERMISSIONS)[number];

export const ROLE_CODES = [
  'super_admin',
  'tenant_admin',
  'executive',
  'store_manager',
  'salesperson',
  'ecommerce_manager',
  'marketing_manager',
  'finance',
  'hr_manager',
  'cx_agent',
  'viewer',
] as const;

export type RoleCode = (typeof ROLE_CODES)[number];

export const VERTICAL_PROFILES = ['retail_jewelry', 'hospitality', 'generic'] as const;
export type VerticalProfile = (typeof VERTICAL_PROFILES)[number];

/** Default permission grants per role (Phase 1 subset). */
export const ROLE_PERMISSION_MAP: Record<RoleCode, PermissionCode[]> = {
  super_admin: [...PERMISSIONS],
  tenant_admin: [
    'identity.user.read',
    'identity.user.write',
    'identity.role.read',
    'tenant.read',
    'tenant.write',
    'tenant.location.read',
    'tenant.location.write',
    'audit.read',
    'security.mfa.manage',
    'security.apikey.manage',
    'crm.customer.read',
    'crm.customer.write',
    'dashboard.read',
  ],
  executive: [
    'identity.user.read',
    'tenant.read',
    'tenant.location.read',
    'audit.read',
    'crm.customer.read',
    'dashboard.read',
  ],
  store_manager: [
    'identity.user.read',
    'tenant.read',
    'tenant.location.read',
    'crm.customer.read',
    'crm.customer.write',
    'dashboard.read',
  ],
  salesperson: [
    'tenant.read',
    'tenant.location.read',
    'crm.customer.read',
    'crm.customer.write',
    'dashboard.read',
  ],
  ecommerce_manager: [
    'tenant.read',
    'crm.customer.read',
    'dashboard.read',
  ],
  marketing_manager: [
    'tenant.read',
    'crm.customer.read',
    'dashboard.read',
  ],
  finance: [
    'tenant.read',
    'audit.read',
    'dashboard.read',
  ],
  hr_manager: [
    'identity.user.read',
    'tenant.read',
    'dashboard.read',
  ],
  cx_agent: [
    'tenant.read',
    'crm.customer.read',
    'crm.customer.write',
    'dashboard.read',
  ],
  viewer: [
    'tenant.read',
    'tenant.location.read',
    'crm.customer.read',
    'dashboard.read',
  ],
};

export function roleRequiresMfa(role: RoleCode): boolean {
  return role === 'super_admin' || role === 'tenant_admin' || role === 'finance';
}
