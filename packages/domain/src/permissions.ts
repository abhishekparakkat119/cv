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
  'crm.lead.read',
  'crm.lead.write',
  'crm.task.read',
  'crm.task.write',
  'crm.appointment.read',
  'crm.appointment.write',
  'dashboard.read',
  'analytics.read',
  'analytics.export',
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

export const LEAD_STAGES = [
  'new',
  'contacted',
  'qualified',
  'appointment',
  'won',
  'lost',
] as const;

export type LeadStage = (typeof LEAD_STAGES)[number];

export const KPI_METRICS = [
  'revenue',
  'revenue_offline',
  'revenue_online',
  'profit',
  'roas',
  'mer',
  'cac',
  'ltv',
  'footfall',
  'conversion_rate',
  'avg_billing',
  'inventory_skus',
  'stockout_risk',
  'retention_rate',
  'repeat_purchase_rate',
  'ad_spend',
] as const;

export type KpiMetric = (typeof KPI_METRICS)[number];

/** Default permission grants per role. */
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
    'crm.lead.read',
    'crm.lead.write',
    'crm.task.read',
    'crm.task.write',
    'crm.appointment.read',
    'crm.appointment.write',
    'dashboard.read',
    'analytics.read',
    'analytics.export',
  ],
  executive: [
    'identity.user.read',
    'tenant.read',
    'tenant.location.read',
    'audit.read',
    'crm.customer.read',
    'crm.lead.read',
    'crm.task.read',
    'crm.appointment.read',
    'dashboard.read',
    'analytics.read',
    'analytics.export',
  ],
  store_manager: [
    'identity.user.read',
    'tenant.read',
    'tenant.location.read',
    'crm.customer.read',
    'crm.customer.write',
    'crm.lead.read',
    'crm.lead.write',
    'crm.task.read',
    'crm.task.write',
    'crm.appointment.read',
    'crm.appointment.write',
    'dashboard.read',
    'analytics.read',
  ],
  salesperson: [
    'tenant.read',
    'tenant.location.read',
    'crm.customer.read',
    'crm.customer.write',
    'crm.lead.read',
    'crm.lead.write',
    'crm.task.read',
    'crm.task.write',
    'crm.appointment.read',
    'crm.appointment.write',
    'dashboard.read',
  ],
  ecommerce_manager: [
    'tenant.read',
    'crm.customer.read',
    'dashboard.read',
    'analytics.read',
  ],
  marketing_manager: [
    'tenant.read',
    'crm.customer.read',
    'crm.lead.read',
    'dashboard.read',
    'analytics.read',
    'analytics.export',
  ],
  finance: [
    'tenant.read',
    'audit.read',
    'dashboard.read',
    'analytics.read',
    'analytics.export',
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
    'crm.lead.read',
    'crm.lead.write',
    'crm.task.read',
    'crm.task.write',
    'crm.appointment.read',
    'crm.appointment.write',
    'dashboard.read',
  ],
  viewer: [
    'tenant.read',
    'tenant.location.read',
    'crm.customer.read',
    'crm.lead.read',
    'dashboard.read',
    'analytics.read',
  ],
};

export function roleRequiresMfa(role: RoleCode): boolean {
  return role === 'super_admin' || role === 'tenant_admin' || role === 'finance';
}
