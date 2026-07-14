import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class EcommerceCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listProducts(tenantId: string) {
    const rows = await this.prisma.product.findMany({
      where: { tenantId },
      orderBy: { updatedAt: 'desc' },
      include: { variants: true },
      take: 100,
    });
    return rows.map(serializeProduct);
  }

  async getProduct(tenantId: string, id: string) {
    const row = await this.prisma.product.findFirst({
      where: { id, tenantId },
      include: {
        variants: true,
        collections: {
          include: { collection: true },
        },
      },
    });
    if (!row) throw new NotFoundError('Product not found');
    return {
      ...serializeProduct(row),
      collections: row.collections.map((c) => c.collection),
    };
  }

  async listCollections(tenantId: string) {
    return this.prisma.collection.findMany({
      where: { tenantId },
      orderBy: { title: 'asc' },
      include: {
        products: {
          include: { product: { select: { id: true, title: true, handle: true } } },
        },
      },
    });
  }

  async listOrders(tenantId: string) {
    const rows = await this.prisma.ecommerceOrder.findMany({
      where: { tenantId },
      orderBy: { placedAt: 'desc' },
      take: 100,
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            mobile: true,
          },
        },
        lines: true,
      },
    });
    return rows.map(serializeOrder);
  }

  async listAbandonedCarts(tenantId: string) {
    const rows = await this.prisma.abandonedCart.findMany({
      where: { tenantId },
      orderBy: { abandonedAt: 'desc' },
      take: 100,
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });
    return rows.map((r) => ({
      ...r,
      cartTotal: r.cartTotal.toString(),
    }));
  }

  async listCoupons(tenantId: string) {
    const rows = await this.prisma.coupon.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({ ...r, value: r.value.toString() }));
  }

  async createCoupon(input: {
    tenantId: string;
    actorUserId: string;
    code: string;
    title?: string;
    discountType: 'percentage' | 'fixed_amount';
    value: string | number;
  }) {
    if (!input.code?.trim()) throw new ValidationError('code is required');
    const value = BigInt(input.value);
    if (value <= 0n) throw new ValidationError('value must be > 0');
    const coupon = await this.prisma.coupon.create({
      data: {
        tenantId: input.tenantId,
        code: input.code.trim().toUpperCase(),
        title: input.title,
        discountType: input.discountType,
        value,
      },
    });
    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'ecommerce.coupon.created',
      entityType: 'coupon',
      entityId: coupon.id,
      after: { ...coupon, value: coupon.value.toString() },
    });
    return { ...coupon, value: coupon.value.toString() };
  }

  async analytics(tenantId: string) {
    const [orders, products, carts] = await Promise.all([
      this.prisma.ecommerceOrder.findMany({
        where: { tenantId },
        include: { lines: true },
      }),
      this.prisma.product.findMany({
        where: { tenantId },
        include: { variants: true },
      }),
      this.prisma.abandonedCart.count({ where: { tenantId, recoveredAt: null } }),
    ]);

    const revenue = orders.reduce((s, o) => s + Number(o.grandTotal), 0);
    const productRevenue = new Map<string, { productId: string; title: string; qty: number; revenue: number }>();
    for (const order of orders) {
      for (const line of order.lines) {
        const key = line.productId ?? line.sku ?? line.title;
        const current = productRevenue.get(key) ?? {
          productId: line.productId ?? key,
          title: line.title,
          qty: 0,
          revenue: 0,
        };
        current.qty += line.qty;
        current.revenue += Number(line.lineTotal);
        productRevenue.set(key, current);
      }
    }

    const topProducts = [...productRevenue.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    const inventoryUnits = products.reduce(
      (s, p) => s + p.variants.reduce((vs, v) => vs + v.inventoryQty, 0),
      0,
    );

    return {
      summary: {
        orders: orders.length,
        revenue,
        avgOrderValue: orders.length ? Math.round(revenue / orders.length) : 0,
        abandonedCarts: carts,
        products: products.length,
        inventoryUnits,
      },
      topProducts,
    };
  }
}

function serializeProduct<
  T extends {
    variants: Array<{
      price: bigint;
      compareAtPrice: bigint | null;
      cost: bigint | null;
    }>;
  },
>(product: T) {
  return {
    ...product,
    variants: product.variants.map((v) => ({
      ...v,
      price: v.price.toString(),
      compareAtPrice: v.compareAtPrice?.toString() ?? null,
      cost: v.cost?.toString() ?? null,
    })),
  };
}

function serializeOrder<
  T extends {
    subtotal: bigint;
    discountTotal: bigint;
    taxTotal: bigint;
    shippingTotal: bigint;
    grandTotal: bigint;
    lines: Array<{ unitPrice: bigint; lineTotal: bigint }>;
  },
>(order: T) {
  return {
    ...order,
    subtotal: order.subtotal.toString(),
    discountTotal: order.discountTotal.toString(),
    taxTotal: order.taxTotal.toString(),
    shippingTotal: order.shippingTotal.toString(),
    grandTotal: order.grandTotal.toString(),
    lines: order.lines.map((l) => ({
      ...l,
      unitPrice: l.unitPrice.toString(),
      lineTotal: l.lineTotal.toString(),
    })),
  };
}
