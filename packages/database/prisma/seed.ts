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

  await seedCrmDemo(jewels.id, admin.id, jewelsAdmin.id);

  console.log('Seeded tenants:', jewels.slug, resorts.slug);
  console.log(
    'Seeded users: admin@parakkat.os / jewels.admin@parakkat.os (password: ChangeMe!123)',
  );
}

async function seedCrmDemo(tenantId: string, adminId: string, salespersonId: string) {
  const thrissur = await prisma.location.findFirst({
    where: { tenantId, code: 'THR-01' },
  });
  if (!thrissur) return;

  const ananya = await prisma.customer.upsert({
    where: { tenantId_mobile: { tenantId, mobile: '+919876543210' } },
    update: {},
    create: {
      tenantId,
      firstName: 'Ananya',
      lastName: 'Nair',
      mobile: '+919876543210',
      email: 'ananya.nair@example.com',
      locationId: thrissur.id,
      salespersonId,
      executiveId: adminId,
      loyaltyPoints: 1200,
      lifetimeValue: BigInt(18500000),
      notes: 'Interested in bridal set · prefers Malayalam WhatsApp',
      consentWhatsapp: true,
      consentCall: true,
      consentEmail: true,
      address: {
        city: 'Thrissur',
        state: 'Kerala',
        country: 'IN',
      },
    },
  });

  const rahul = await prisma.customer.upsert({
    where: { tenantId_mobile: { tenantId, mobile: '+919812345678' } },
    update: {},
    create: {
      tenantId,
      firstName: 'Rahul',
      lastName: 'Menon',
      mobile: '+919812345678',
      email: 'rahul.menon@example.com',
      locationId: thrissur.id,
      salespersonId,
      loyaltyPoints: 400,
      lifetimeValue: BigInt(4200000),
      notes: 'Looking for engagement ring under 2L',
      consentWhatsapp: true,
      consentSms: true,
    },
  });

  const existingLead = await prisma.lead.findFirst({
    where: { tenantId, customerId: ananya.id, title: 'Bridal collection enquiry' },
  });
  let bridalLead = existingLead;
  if (!bridalLead) {
    bridalLead = await prisma.lead.create({
      data: {
        tenantId,
        customerId: ananya.id,
        title: 'Bridal collection enquiry',
        source: 'walkin',
        stage: 'qualified',
        score: 80,
        ownerId: salespersonId,
        locationId: thrissur.id,
        expectedValue: BigInt(35000000),
        nextFollowUpAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      },
    });
  }

  const existingRahulLead = await prisma.lead.findFirst({
    where: { tenantId, customerId: rahul.id, title: 'Engagement ring' },
  });
  if (!existingRahulLead) {
    await prisma.lead.create({
      data: {
        tenantId,
        customerId: rahul.id,
        title: 'Engagement ring',
        source: 'whatsapp',
        stage: 'contacted',
        score: 55,
        ownerId: salespersonId,
        locationId: thrissur.id,
        expectedValue: BigInt(18000000),
        nextFollowUpAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
  }

  const openTask = await prisma.task.findFirst({
    where: { tenantId, title: 'Send bridal catalogue to Ananya' },
  });
  if (!openTask) {
    await prisma.task.create({
      data: {
        tenantId,
        title: 'Send bridal catalogue to Ananya',
        description: 'WhatsApp PDF of new bridal sets',
        status: 'open',
        dueAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
        reminderAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
        assigneeId: salespersonId,
        customerId: ananya.id,
        leadId: bridalLead.id,
        createdById: adminId,
      },
    });
  }

  const appt = await prisma.appointment.findFirst({
    where: { tenantId, customerId: ananya.id, notes: 'In-store bridal try-on' },
  });
  if (!appt) {
    const start = new Date();
    start.setDate(start.getDate() + 2);
    start.setHours(11, 0, 0, 0);
    const end = new Date(start);
    end.setHours(12, 0, 0, 0);
    await prisma.appointment.create({
      data: {
        tenantId,
        customerId: ananya.id,
        leadId: bridalLead.id,
        locationId: thrissur.id,
        startsAt: start,
        endsAt: end,
        status: 'scheduled',
        channel: 'whatsapp',
        notes: 'In-store bridal try-on',
      },
    });
  }

  const note = await prisma.communication.findFirst({
    where: { tenantId, customerId: ananya.id, subject: 'Store visit note' },
  });
  if (!note) {
    await prisma.communication.create({
      data: {
        tenantId,
        customerId: ananya.id,
        channel: 'note',
        direction: 'internal',
        subject: 'Store visit note',
        body: 'Visited Thrissur flagship. Liked rose-gold bridal necklace.',
        occurredAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.customer.update({
      where: { id: ananya.id },
      data: { lastCommunicationAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    });
  }

  const visit = await prisma.storeVisit.findFirst({
    where: { tenantId, customerId: ananya.id, purpose: 'Bridal browsing' },
  });
  if (!visit) {
    await prisma.storeVisit.create({
      data: {
        tenantId,
        customerId: ananya.id,
        locationId: thrissur.id,
        salespersonId,
        visitedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        purpose: 'Bridal browsing',
        converted: false,
        notes: 'Follow up with appointment',
      },
    });
  }

  const wish = await prisma.wishlistItem.findFirst({
    where: { tenantId, customerId: ananya.id, title: 'Rose-gold bridal necklace' },
  });
  if (!wish) {
    await prisma.wishlistItem.create({
      data: {
        tenantId,
        customerId: ananya.id,
        title: 'Rose-gold bridal necklace',
        notes: 'Shown in store · SKU pending Shopify sync',
      },
    });
  }

  console.log('Seeded CRM demo customers/leads for', tenantId);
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
