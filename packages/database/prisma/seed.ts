import { PrismaClient, VerticalProfile } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  PERMISSIONS,
  ROLE_CODES,
  ROLE_PERMISSION_MAP,
  type RoleCode,
} from '@parakkat/domain';

const prisma = new PrismaClient();

async function ensureRoleBinding(userId: string, tenantId: string, roleId: string) {
  const existing = await prisma.roleBinding.findFirst({
    where: { userId, tenantId, roleId, locationId: null },
  });
  if (!existing) {
    await prisma.roleBinding.create({
      data: { userId, tenantId, roleId },
    });
  }
}

async function seedRolesAndPermissions() {
  for (const code of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code, description: code },
    });
  }

  const roleNames: Record<RoleCode, string> = {
    super_admin: 'Super Admin',
    tenant_admin: 'Tenant Admin',
    executive: 'Executive',
    store_manager: 'Store Manager',
    salesperson: 'Salesperson',
    ecommerce_manager: 'Ecommerce Manager',
    marketing_manager: 'Marketing Manager',
    finance: 'Finance',
    hr_manager: 'HR Manager',
    cx_agent: 'CX Agent',
    viewer: 'Viewer',
  };

  for (const code of ROLE_CODES) {
    const role = await prisma.role.upsert({
      where: { code },
      update: { name: roleNames[code] },
      create: { code, name: roleNames[code], description: roleNames[code] },
    });

    for (const permissionCode of ROLE_PERMISSION_MAP[code]) {
      const permission = await prisma.permission.findUniqueOrThrow({
        where: { code: permissionCode },
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: permission.id,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId: permission.id,
        },
      });
    }
  }
}

async function seedTenantsAndUsers() {
  const jewels = await prisma.tenant.upsert({
    where: { slug: 'parakkat-jewels' },
    update: {},
    create: {
      slug: 'parakkat-jewels',
      name: 'Parakkat Jewels',
      verticalProfile: VerticalProfile.retail_jewelry,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
    },
  });

  const resorts = await prisma.tenant.upsert({
    where: { slug: 'parakkat-nature-resorts' },
    update: {},
    create: {
      slug: 'parakkat-nature-resorts',
      name: 'Parakkat Nature Resorts',
      verticalProfile: VerticalProfile.hospitality,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
    },
  });

  await prisma.location.upsert({
    where: { tenantId_code: { tenantId: jewels.id, code: 'THR-01' } },
    update: {},
    create: {
      tenantId: jewels.id,
      code: 'THR-01',
      name: 'Thrissur Flagship',
      type: 'store',
      address: { city: 'Thrissur', state: 'Kerala', country: 'IN' },
    },
  });

  await prisma.location.upsert({
    where: { tenantId_code: { tenantId: jewels.id, code: 'EKM-01' } },
    update: {},
    create: {
      tenantId: jewels.id,
      code: 'EKM-01',
      name: 'Ernakulam',
      type: 'store',
      address: { city: 'Ernakulam', state: 'Kerala', country: 'IN' },
    },
  });

  await prisma.location.upsert({
    where: { tenantId_code: { tenantId: resorts.id, code: 'RES-01' } },
    update: {},
    create: {
      tenantId: resorts.id,
      code: 'RES-01',
      name: 'Parakkat Nature Resort',
      type: 'resort',
      address: { state: 'Kerala', country: 'IN' },
    },
  });

  const passwordHash = await bcrypt.hash('ChangeMe!123', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@parakkat.os' },
    update: { passwordHash, status: 'ACTIVE' },
    create: {
      email: 'admin@parakkat.os',
      name: 'Parakkat Super Admin',
      phone: '+919999000001',
      status: 'ACTIVE',
      passwordHash,
    },
  });

  const jewelsAdmin = await prisma.user.upsert({
    where: { email: 'jewels.admin@parakkat.os' },
    update: { passwordHash, status: 'ACTIVE' },
    create: {
      email: 'jewels.admin@parakkat.os',
      name: 'Jewels Tenant Admin',
      phone: '+919999000002',
      status: 'ACTIVE',
      passwordHash,
    },
  });

  const superAdminRole = await prisma.role.findUniqueOrThrow({
    where: { code: 'super_admin' },
  });
  const tenantAdminRole = await prisma.role.findUniqueOrThrow({
    where: { code: 'tenant_admin' },
  });

  await ensureRoleBinding(admin.id, jewels.id, superAdminRole.id);
  await ensureRoleBinding(admin.id, resorts.id, superAdminRole.id);
  await ensureRoleBinding(jewelsAdmin.id, jewels.id, tenantAdminRole.id);

  console.log('Seeded tenants:', jewels.slug, resorts.slug);
  console.log(
    'Seeded users: admin@parakkat.os / jewels.admin@parakkat.os (password: ChangeMe!123)',
  );
}

async function main() {
  await seedRolesAndPermissions();
  await seedTenantsAndUsers();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
