import { PrismaClient, VerticalProfile } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  PERMISSIONS,
  ROLE_CODES,
  ROLE_PERMISSION_MAP,
  type RoleCode,
} from '@parakkat/domain';
import { seedPhase8Marketing } from './seed-phase8';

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
  await seedAnalyticsDemo(jewels.id, admin.id, jewelsAdmin.id);
  await seedRetailDemo(jewels.id, admin.id, jewelsAdmin.id);
  await seedEcommerceDemo(jewels.id, admin.id);
  await seedInventoryFinanceDemo(jewels.id, admin.id);
  await seedNotificationsAutomationDemo(jewels.id, admin.id);
  await seedPhase8Marketing(prisma, jewels.id);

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

async function seedAnalyticsDemo(
  tenantId: string,
  adminId: string,
  salespersonId: string,
) {
  const stores = await prisma.location.findMany({
    where: { tenantId, type: 'store', deletedAt: null },
    orderBy: { code: 'asc' },
  });
  if (!stores.length) return;

  const today = new Date();
  const start = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );

  // Clear existing demo snapshots for deterministic reseed
  await prisma.kpiSnapshot.deleteMany({
    where: {
      tenantId,
      metric: {
        in: [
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
          'salesperson_revenue',
          'product_revenue',
          'campaign_revenue',
        ],
      },
    },
  });

  for (let i = 13; i >= 0; i--) {
    const day = new Date(start.getTime() - i * 24 * 60 * 60 * 1000);
    const weekendBoost = day.getUTCDay() === 0 || day.getUTCDay() === 6 ? 1.18 : 1;
    const wave = 1 + 0.08 * Math.sin(i / 2);

    const offline = BigInt(Math.round(18_500_000_00 * weekendBoost * wave)); // ~₹1.85 Cr/day in paise-ish scaled for demo
    // Use more realistic daily jewelry demo figures (paise): ~₹45L offline / ₹8L online
    const offlinePaise = BigInt(Math.round(45_00_000_00 * weekendBoost * wave));
    const onlinePaise = BigInt(Math.round(8_00_000_00 * weekendBoost * wave));
    const totalPaise = offlinePaise + onlinePaise;
    const profitPaise = BigInt(Math.round(Number(totalPaise) * 0.18));
    const adSpendPaise = BigInt(Math.round(2_40_000_00 * wave));
    const footfall = Math.round(420 * weekendBoost * wave);
    const conversion = Number((0.24 + 0.03 * Math.sin(i)).toFixed(4));
    const roas = Number((Number(onlinePaise) / Number(adSpendPaise)).toFixed(2));
    const mer = Number((Number(totalPaise) / Number(adSpendPaise)).toFixed(2));

    void offline; // superseded by offlinePaise

    await upsertKpi(tenantId, null, 'revenue', day, totalPaise);
    await upsertKpi(tenantId, null, 'revenue_offline', day, offlinePaise);
    await upsertKpi(tenantId, null, 'revenue_online', day, onlinePaise);
    await upsertKpi(tenantId, null, 'profit', day, profitPaise);
    await upsertKpi(tenantId, null, 'ad_spend', day, adSpendPaise);
    await upsertKpiNum(tenantId, null, 'roas', day, roas);
    await upsertKpiNum(tenantId, null, 'mer', day, mer);
    await upsertKpi(tenantId, null, 'cac', day, BigInt(45_000_00));
    await upsertKpi(tenantId, null, 'ltv', day, BigInt(1_25_000_00));
    await upsertKpi(tenantId, null, 'footfall', day, BigInt(footfall));
    await upsertKpiNum(tenantId, null, 'conversion_rate', day, conversion);
    await upsertKpi(
      tenantId,
      null,
      'avg_billing',
      day,
      BigInt(Math.round(Number(offlinePaise) / Math.max(footfall * conversion, 1))),
    );
    await upsertKpi(tenantId, null, 'inventory_skus', day, BigInt(12450));
    await upsertKpi(tenantId, null, 'stockout_risk', day, BigInt(86));
    await upsertKpiNum(tenantId, null, 'retention_rate', day, 0.42);
    await upsertKpiNum(tenantId, null, 'repeat_purchase_rate', day, 0.31);

    // Per-store split
    let remaining = offlinePaise;
    for (let s = 0; s < stores.length; s++) {
      const store = stores[s]!;
      const share =
        s === stores.length - 1
          ? remaining
          : BigInt(Math.round(Number(offlinePaise) * (s === 0 ? 0.58 : 0.42)));
      remaining -= share;
      await upsertKpi(tenantId, store.id, 'revenue', day, share);
      await upsertKpi(
        tenantId,
        store.id,
        'footfall',
        day,
        BigInt(Math.round(footfall * (s === 0 ? 0.55 : 0.45))),
      );
    }

    await prisma.kpiSnapshot.create({
      data: {
        tenantId,
        metric: 'salesperson_revenue',
        grain: 'day',
        periodStart: day,
        valueInt: BigInt(Math.round(Number(offlinePaise) * 0.35)),
        dimensions: { userId: salespersonId, name: 'Jewels Tenant Admin' },
      },
    });
    await prisma.kpiSnapshot.create({
      data: {
        tenantId,
        metric: 'salesperson_revenue',
        grain: 'day',
        periodStart: day,
        valueInt: BigInt(Math.round(Number(offlinePaise) * 0.25)),
        dimensions: { userId: adminId, name: 'Parakkat Super Admin' },
      },
    });

    await prisma.kpiSnapshot.create({
      data: {
        tenantId,
        metric: 'product_revenue',
        grain: 'day',
        periodStart: day,
        valueInt: BigInt(Math.round(Number(totalPaise) * 0.22)),
        dimensions: { id: 'sku-bridal-necklace', name: 'Bridal Necklace' },
      },
    });
    await prisma.kpiSnapshot.create({
      data: {
        tenantId,
        metric: 'product_revenue',
        grain: 'day',
        periodStart: day,
        valueInt: BigInt(Math.round(Number(totalPaise) * 0.18)),
        dimensions: { id: 'sku-engagement-ring', name: 'Engagement Ring' },
      },
    });
    await prisma.kpiSnapshot.create({
      data: {
        tenantId,
        metric: 'campaign_revenue',
        grain: 'day',
        periodStart: day,
        valueInt: onlinePaise,
        dimensions: { id: 'meta-bridal-lookalike', name: 'Meta Bridal Lookalike' },
      },
    });
  }

  await prisma.aiRecommendation.deleteMany({ where: { tenantId } });
  await prisma.aiRecommendation.createMany({
    data: [
      {
        tenantId,
        title: 'Increase Meta budget on bridal lookalike',
        rationale: 'ROAS above 3.2 for 7 days with headroom on frequency.',
        impact: 'high',
        category: 'marketing',
      },
      {
        tenantId,
        title: 'Replenish rose-gold bridal necklace',
        rationale: 'Stockout risk elevated; wishlist demand rising in Thrissur.',
        impact: 'high',
        category: 'inventory',
      },
      {
        tenantId,
        title: 'Push appointment reminders for qualified bridal leads',
        rationale: 'Conversion lifts when follow-up happens within 24h.',
        impact: 'medium',
        category: 'sales',
      },
    ],
  });

  console.log('Seeded analytics KPI snapshots + AI recommendations for', tenantId);
}

async function upsertKpi(
  tenantId: string,
  locationId: string | null,
  metric: string,
  periodStart: Date,
  valueInt: bigint,
) {
  const existing = await prisma.kpiSnapshot.findFirst({
    where: { tenantId, locationId, metric, grain: 'day', periodStart },
  });
  if (existing) {
    await prisma.kpiSnapshot.update({
      where: { id: existing.id },
      data: { valueInt, valueNum: null },
    });
    return;
  }
  await prisma.kpiSnapshot.create({
    data: {
      tenantId,
      locationId,
      metric,
      grain: 'day',
      periodStart,
      valueInt,
    },
  });
}

async function upsertKpiNum(
  tenantId: string,
  locationId: string | null,
  metric: string,
  periodStart: Date,
  valueNum: number,
) {
  const existing = await prisma.kpiSnapshot.findFirst({
    where: { tenantId, locationId, metric, grain: 'day', periodStart },
  });
  if (existing) {
    await prisma.kpiSnapshot.update({
      where: { id: existing.id },
      data: { valueNum, valueInt: null },
    });
    return;
  }
  await prisma.kpiSnapshot.create({
    data: {
      tenantId,
      locationId,
      metric,
      grain: 'day',
      periodStart,
      valueNum,
    },
  });
}


async function seedRetailDemo(tenantId: string, adminId: string, salespersonId: string) {
  const thrissur = await prisma.location.findFirst({ where: { tenantId, code: 'THR-01' } });
  const ernakulam = await prisma.location.findFirst({ where: { tenantId, code: 'EKM-01' } });
  if (!thrissur || !ernakulam) return;

  const ananya = await prisma.customer.findFirst({
    where: { tenantId, mobile: '+919876543210' },
  });

  for (const loc of [thrissur, ernakulam]) {
    const whCode = `WH-${loc.code}`;
    let warehouse = await prisma.warehouse.findUnique({
      where: { tenantId_code: { tenantId, code: whCode } },
    });
    if (!warehouse) {
      warehouse = await prisma.warehouse.create({
        data: {
          tenantId,
          locationId: loc.id,
          code: whCode,
          name: `${loc.name} Floor Stock`,
        },
      });
    }
    const sku = 'BRIDAL-NG-01';
    const stock = await prisma.stockItem.findUnique({
      where: { warehouseId_sku: { warehouseId: warehouse.id, sku } },
    });
    if (!stock) {
      await prisma.stockItem.create({
        data: {
          tenantId,
          warehouseId: warehouse.id,
          sku,
          title: 'Rose-gold bridal necklace',
          onHand: 12,
          reorderPoint: 3,
        },
      });
    }

    const today = new Date();
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    await prisma.footfallSnapshot.upsert({
      where: {
        tenantId_locationId_date: {
          tenantId,
          locationId: loc.id,
          date: day,
        },
      },
      update: { count: loc.code === 'THR-01' ? 86 : 64 },
      create: {
        tenantId,
        locationId: loc.id,
        date: day,
        count: loc.code === 'THR-01' ? 86 : 64,
        source: 'manual',
      },
    });

    const existingTarget = await prisma.salesTarget.findFirst({
      where: {
        tenantId,
        locationId: loc.id,
        userId: null,
        periodType: 'daily',
        periodStart: day,
      },
    });
    if (!existingTarget) {
      await prisma.salesTarget.create({
        data: {
          tenantId,
          locationId: loc.id,
          periodType: 'daily',
          periodStart: day,
          targetAmount: BigInt(loc.code === 'THR-01' ? 50_00_000_00 : 35_00_000_00),
        },
      });
    }
  }

  const existingWalkIn = await prisma.walkIn.findFirst({
    where: { tenantId, locationId: thrissur.id, purpose: 'Bridal browsing seed' },
  });
  if (!existingWalkIn) {
    await prisma.walkIn.create({
      data: {
        tenantId,
        locationId: thrissur.id,
        customerId: ananya?.id,
        salespersonId,
        arrivedAt: new Date(),
        purpose: 'Bridal browsing seed',
        converted: false,
        notes: 'Seeded walk-in for Phase 4 demo',
      },
    });
  }

  console.log('Seeded offline retail demo for', tenantId);
}

async function seedEcommerceDemo(tenantId: string, actorUserId: string) {
  const existing = await prisma.product.findFirst({
    where: { tenantId, externalId: 'sh_prod_bridal_ng' },
  });
  if (existing) {
    console.log('Ecommerce demo already present for', tenantId);
    return;
  }

  // Credential is created via API connect in smoke tests; seed catalog rows directly.
  const bridal = await prisma.product.create({
    data: {
      tenantId,
      externalId: 'sh_prod_bridal_ng',
      title: 'Rose-gold bridal necklace',
      handle: 'rose-gold-bridal-necklace',
      status: 'active',
      vendor: 'Parakkat Jewels',
      productType: 'Necklace',
      tags: ['bridal', 'online'],
      variants: {
        create: [{
          tenantId,
          externalId: 'sh_var_bridal_ng',
          sku: 'BRIDAL-NG-01',
          title: 'Default',
          price: BigInt(18500000),
          compareAtPrice: BigInt(19900000),
          inventoryQty: 8,
        }],
      },
    },
  });

  await prisma.product.create({
    data: {
      tenantId,
      externalId: 'sh_prod_diamond_stud',
      title: 'Diamond stud earrings',
      handle: 'diamond-stud-earrings',
      status: 'active',
      vendor: 'Parakkat Jewels',
      productType: 'Earrings',
      tags: ['everyday', 'online'],
      variants: {
        create: [{
          tenantId,
          externalId: 'sh_var_diamond_stud',
          sku: 'DSTUD-01',
          title: '0.5ct pair',
          price: BigInt(4200000),
          inventoryQty: 24,
        }],
      },
    },
  });

  const bridalCol = await prisma.collection.create({
    data: {
      tenantId,
      externalId: 'sh_col_bridal',
      title: 'Bridal Edit',
      handle: 'bridal-edit',
    },
  });
  await prisma.collectionProduct.create({
    data: { tenantId, collectionId: bridalCol.id, productId: bridal.id, position: 0 },
  });

  await prisma.coupon.create({
    data: {
      tenantId,
      externalId: 'sh_coupon_welcome10',
      code: 'WELCOME10',
      title: 'Welcome 10% off',
      discountType: 'percentage',
      value: BigInt(10),
    },
  });

  const ananya = await prisma.customer.findFirst({
    where: { tenantId, mobile: '+919876543210' },
  });
  if (ananya) {
    await prisma.wishlistItem.create({
      data: {
        tenantId,
        customerId: ananya.id,
        productId: bridal.id,
        title: bridal.title,
        notes: 'Wishlisted from Shopify PDP',
      },
    });
  }

  console.log('Seeded ecommerce demo catalog for', tenantId, 'actor', actorUserId);
}


async function seedInventoryFinanceDemo(tenantId: string, actorUserId: string) {
  const thrissur = await prisma.location.findFirst({ where: { tenantId, code: 'THR-01' } });
  if (!thrissur) return;

  let warehouse = await prisma.warehouse.findUnique({
    where: { tenantId_code: { tenantId, code: 'WH-THR-01' } },
  });
  if (!warehouse) {
    warehouse = await prisma.warehouse.create({
      data: {
        tenantId,
        locationId: thrissur.id,
        code: 'WH-THR-01',
        name: 'Thrissur Flagship Floor Stock',
      },
    });
  }

  await prisma.stockItem.updateMany({
    where: { tenantId, warehouseId: warehouse.id, sku: 'BRIDAL-NG-01' },
    data: { unitCost: BigInt(12000000), lastReceivedAt: new Date(Date.now() - 20 * 86400000), reorderPoint: 3 },
  });

  let vendor = await prisma.vendor.findFirst({ where: { tenantId, name: 'Kerala Gold Refinery' } });
  if (!vendor) {
    vendor = await prisma.vendor.create({
      data: {
        tenantId,
        name: 'Kerala Gold Refinery',
        contact: { phone: '+914871234567', email: 'sales@kgr.example.com' },
        notes: 'Primary bullion / jewellery supplier',
      },
    });
  }

  const existingPo = await prisma.purchaseOrder.findFirst({
    where: { tenantId, poNumber: 'PO-2026-SEED' },
  });
  if (!existingPo) {
    await prisma.purchaseOrder.create({
      data: {
        tenantId,
        vendorId: vendor.id,
        warehouseId: warehouse.id,
        poNumber: 'PO-2026-SEED',
        status: 'ordered',
        orderedAt: new Date(),
        expectedAt: new Date(Date.now() + 5 * 86400000),
        subtotal: BigInt(24000000),
        grandTotal: BigInt(24000000),
        notes: 'Seed PO for Phase 6',
        lines: {
          create: [{
            tenantId,
            sku: 'BRIDAL-NG-01',
            title: 'Rose-gold bridal necklace',
            qtyOrdered: 2,
            unitCost: BigInt(12000000),
            lineTotal: BigInt(24000000),
          }],
        },
      },
    });
  }

  const expense = await prisma.expense.findFirst({
    where: { tenantId, notes: 'Phase 6 seed rent' },
  });
  if (!expense) {
    const row = await prisma.expense.create({
      data: {
        tenantId,
        category: 'rent',
        amount: BigInt(25000000),
        incurredAt: new Date(),
        vendorName: 'Thrissur Mall',
        notes: 'Phase 6 seed rent',
      },
    });
    await prisma.ledgerEntry.createMany({
      data: [
        {
          tenantId,
          accountCode: '5000-expense-rent',
          direction: 'debit',
          amount: row.amount,
          memo: row.notes,
          referenceType: 'expense',
          referenceId: row.id,
          occurredAt: row.incurredAt,
        },
        {
          tenantId,
          accountCode: '1000-cash',
          direction: 'credit',
          amount: row.amount,
          memo: row.notes,
          referenceType: 'expense',
          referenceId: row.id,
          occurredAt: row.incurredAt,
        },
      ],
    });
  }

  console.log('Seeded inventory/finance demo for', tenantId, 'actor', actorUserId);
}


async function seedNotificationsAutomationDemo(tenantId: string, actorUserId: string) {
  const templates: Array<{ channel: string; code: string; subject?: string; body: string }> = [
    { channel: 'whatsapp', code: 'post_purchase_thanks', body: 'Thank you {{customerName}}! Your purchase of ₹{{amount}} is confirmed.' },
    { channel: 'email', code: 'review_request', subject: 'How was your Parakkat experience?', body: 'Hi {{customerName}}, please leave a review for order {{orderNumber}}.' },
    { channel: 'whatsapp', code: 'referral_invite', body: 'Share Parakkat with friends and earn loyalty points, {{customerName}}!' },
    { channel: 'sms', code: 'cart_recovery_sms', body: 'You left items in your cart. Complete checkout today.' },
    { channel: 'email', code: 'cart_recovery_email', subject: 'Your cart is waiting', body: 'Come back for {{customerName}} — exclusive bridal picks.' },
    { channel: 'whatsapp', code: 'lead_follow_up', body: 'Following up on your enquiry, {{customerName}}.' },
    { channel: 'sms', code: 'appt_reminder_24h', body: 'Reminder: appointment tomorrow.' },
    { channel: 'whatsapp', code: 'appt_reminder_2h', body: 'See you in 2 hours at Parakkat Jewels.' },
    { channel: 'whatsapp', code: 'birthday_offer', body: 'Happy birthday {{customerName}}! Enjoy WELCOME10.' },
    { channel: 'email', code: 'winback_offer', subject: 'We miss you', body: 'A special offer awaits, {{customerName}}.' },
    { channel: 'slack', code: 'stock_reorder_alert', body: 'Stock below reorder for SKU — check inventory.' },
    { channel: 'slack', code: 'vip_walkin', body: 'VIP walk-in alert.' },
    { channel: 'whatsapp', code: 'no_show_recovery', body: 'Sorry we missed you — reschedule anytime.' },
    { channel: 'slack', code: 'offline_attribution_ping', body: 'Shopify order synced — ping offline attribution.' },
    { channel: 'slack', code: 'negative_review', body: 'Negative review received — escalate.' },
    { channel: 'slack', code: 'target_miss_alert', body: 'Store missed daily target.' },
    { channel: 'whatsapp', code: 'resort_pre_arrival', body: 'Looking forward to hosting you soon.' },
    { channel: 'email', code: 'resort_post_stay', subject: 'Thank you for staying', body: 'Share your review and book again.' },
    { channel: 'push', code: 'salesperson_digest', body: 'Your daily tasks and targets are ready.' },
  ];

  for (const t of templates) {
    await prisma.notificationTemplate.upsert({
      where: {
        tenantId_channel_code_locale: {
          tenantId,
          channel: t.channel,
          code: t.code,
          locale: 'en-IN',
        },
      },
      update: { body: t.body, subject: t.subject },
      create: {
        tenantId,
        channel: t.channel,
        code: t.code,
        locale: 'en-IN',
        subject: t.subject,
        body: t.body,
      },
    });
  }

  const existing = await prisma.workflowDefinition.findFirst({
    where: { tenantId, recipeCode: 'post_purchase_journey' },
  });
  if (!existing) {
    const graph = {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'CustomerPurchased' } },
        { id: 'wa', type: 'send_notification', config: { channel: 'whatsapp', templateCode: 'post_purchase_thanks' } },
        { id: 'd1', type: 'delay', config: { hours: 24 } },
        { id: 'em', type: 'send_notification', config: { channel: 'email', templateCode: 'review_request' } },
      ],
      edges: [
        { from: 't', to: 'wa' },
        { from: 'wa', to: 'd1' },
        { from: 'd1', to: 'em' },
      ],
    };
    await prisma.workflowDefinition.create({
      data: {
        tenantId,
        name: 'Post-purchase journey',
        description: 'Seeded published journey for Phase 7',
        status: 'published',
        triggerType: 'CustomerPurchased',
        recipeCode: 'post_purchase_journey',
        graph,
      },
    });
  }

  console.log('Seeded notifications/automation demo for', tenantId, 'actor', actorUserId);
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
