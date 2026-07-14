import { Injectable } from '@nestjs/common';
import { ValidationError } from '@parakkat/domain';
import { normalizeEmail, normalizePhone } from '@parakkat/utils';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import { LedgerService } from '../../finance/application/ledger.service';
import { AutomationService } from '../../automation/application/automation.service';
import { ShopifyConnectService } from './shopify-connect.service';
import { shopifyHmacValid } from '../../../shared/crypto/field-crypto';
import { demoShopifyCatalog } from './demo-catalog';

@Injectable()
export class ShopifySyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connect: ShopifyConnectService,
    private readonly audit: AuditService,
    private readonly ledger: LedgerService,
    private readonly automation: AutomationService,
  ) {}

  async trigger(tenantId: string, actorUserId: string) {
    const cred = await this.connect.loadPayload(tenantId);
    const catalog =
      cred.mode === 'demo'
        ? demoShopifyCatalog()
        : demoShopifyCatalog(); // live Admin API pull lands in a later hardening pass

    const result = {
      products: 0,
      collections: 0,
      orders: 0,
      carts: 0,
      coupons: 0,
    };

    for (const product of catalog.products) {
      await this.upsertProduct(tenantId, product);
      result.products += 1;
    }
    for (const collection of catalog.collections) {
      await this.upsertCollection(tenantId, collection);
      result.collections += 1;
    }
    for (const coupon of catalog.coupons) {
      await this.upsertCoupon(tenantId, coupon);
      result.coupons += 1;
    }
    for (const cart of catalog.abandonedCarts) {
      await this.upsertAbandonedCart(tenantId, cart);
      result.carts += 1;
    }
    for (const order of catalog.orders) {
      await this.upsertOrder(tenantId, order);
      result.orders += 1;
    }

    await this.audit.record({
      tenantId,
      actorUserId,
      action: 'ecommerce.sync.triggered',
      entityType: 'shopify_sync',
      entityId: tenantId,
      after: { mode: cred.mode, ...result },
    });

    return { mode: cred.mode, ...result };
  }

  async handleWebhook(input: {
    shopDomain: string;
    topic: string;
    hmac: string | undefined;
    rawBody: Buffer;
    payload: Record<string, unknown>;
  }) {
    const tenantId = await this.connect.findTenantByShopDomain(input.shopDomain);
    if (!tenantId) {
      throw new ValidationError('Unknown Shopify shop domain');
    }
    const cred = await this.connect.loadPayload(tenantId);
    if (!shopifyHmacValid(input.rawBody, cred.webhookSecret, input.hmac)) {
      throw new ValidationError('Invalid Shopify HMAC');
    }

    const externalId =
      input.payload.id !== undefined && input.payload.id !== null
        ? String(input.payload.id)
        : null;

    await this.prisma.shopifyWebhookEvent.create({
      data: {
        tenantId,
        topic: input.topic,
        shopDomain: cred.shopDomain,
        externalId,
        payload: input.payload as Prisma.InputJsonValue,
        status: 'processed',
        processedAt: new Date(),
      },
    });

    const topic = input.topic.toLowerCase();
    if (topic.startsWith('products/')) {
      await this.upsertProduct(tenantId, normalizeProductPayload(input.payload));
    } else if (topic.startsWith('orders/')) {
      await this.upsertOrder(tenantId, normalizeOrderPayload(input.payload));
    } else if (topic.startsWith('checkouts/')) {
      await this.upsertAbandonedCart(
        tenantId,
        normalizeCheckoutPayload(input.payload),
      );
    } else if (topic.includes('discount') || topic.startsWith('price_rules/')) {
      await this.upsertCoupon(tenantId, normalizeCouponPayload(input.payload));
    }

    return { ok: true, tenantId, topic: input.topic };
  }

  async upsertProduct(
    tenantId: string,
    product: {
      externalId: string;
      title: string;
      handle?: string;
      status?: string;
      vendor?: string;
      productType?: string;
      tags?: string[];
      images?: unknown;
      variants: Array<{
        externalId: string;
        sku?: string;
        barcode?: string;
        title?: string;
        price: bigint | number | string;
        compareAtPrice?: bigint | number | string | null;
        inventoryQty?: number;
      }>;
    },
  ) {
    const row = await this.prisma.product.upsert({
      where: {
        tenantId_externalId: { tenantId, externalId: product.externalId },
      },
      update: {
        title: product.title,
        handle: product.handle,
        status: product.status ?? 'active',
        vendor: product.vendor,
        productType: product.productType,
        tags: product.tags ?? [],
        images: product.images as Prisma.InputJsonValue | undefined,
      },
      create: {
        tenantId,
        externalId: product.externalId,
        title: product.title,
        handle: product.handle,
        status: product.status ?? 'active',
        vendor: product.vendor,
        productType: product.productType,
        tags: product.tags ?? [],
        images: product.images as Prisma.InputJsonValue | undefined,
      },
    });

    for (const v of product.variants) {
      await this.prisma.productVariant.upsert({
        where: {
          tenantId_externalId: { tenantId, externalId: v.externalId },
        },
        update: {
          productId: row.id,
          sku: v.sku,
          barcode: v.barcode,
          title: v.title,
          price: BigInt(v.price),
          compareAtPrice:
            v.compareAtPrice === undefined || v.compareAtPrice === null
              ? null
              : BigInt(v.compareAtPrice),
          inventoryQty: v.inventoryQty ?? 0,
        },
        create: {
          tenantId,
          productId: row.id,
          externalId: v.externalId,
          sku: v.sku,
          barcode: v.barcode,
          title: v.title,
          price: BigInt(v.price),
          compareAtPrice:
            v.compareAtPrice === undefined || v.compareAtPrice === null
              ? null
              : BigInt(v.compareAtPrice),
          inventoryQty: v.inventoryQty ?? 0,
        },
      });
    }

    return row;
  }

  async upsertCollection(
    tenantId: string,
    collection: {
      externalId: string;
      title: string;
      handle?: string;
      productExternalIds?: string[];
    },
  ) {
    const row = await this.prisma.collection.upsert({
      where: {
        tenantId_externalId: { tenantId, externalId: collection.externalId },
      },
      update: {
        title: collection.title,
        handle: collection.handle,
      },
      create: {
        tenantId,
        externalId: collection.externalId,
        title: collection.title,
        handle: collection.handle,
      },
    });

    if (collection.productExternalIds?.length) {
      let position = 0;
      for (const ext of collection.productExternalIds) {
        const product = await this.prisma.product.findUnique({
          where: { tenantId_externalId: { tenantId, externalId: ext } },
        });
        if (!product) continue;
        await this.prisma.collectionProduct.upsert({
          where: {
            collectionId_productId: {
              collectionId: row.id,
              productId: product.id,
            },
          },
          update: { position },
          create: {
            tenantId,
            collectionId: row.id,
            productId: product.id,
            position,
          },
        });
        position += 1;
      }
    }

    return row;
  }

  async upsertCoupon(
    tenantId: string,
    coupon: {
      externalId: string;
      code: string;
      title?: string;
      discountType: string;
      value: bigint | number | string;
      status?: string;
    },
  ) {
    return this.prisma.coupon.upsert({
      where: {
        tenantId_externalId: { tenantId, externalId: coupon.externalId },
      },
      update: {
        code: coupon.code.toUpperCase(),
        title: coupon.title,
        discountType: coupon.discountType,
        value: BigInt(coupon.value),
        status: coupon.status ?? 'active',
      },
      create: {
        tenantId,
        externalId: coupon.externalId,
        code: coupon.code.toUpperCase(),
        title: coupon.title,
        discountType: coupon.discountType,
        value: BigInt(coupon.value),
        status: coupon.status ?? 'active',
      },
    });
  }

  async upsertAbandonedCart(
    tenantId: string,
    cart: {
      externalId: string;
      email?: string;
      mobile?: string;
      cartTotal: bigint | number | string;
      itemCount?: number;
      abandonedAt: string | Date;
      raw?: unknown;
    },
  ) {
    const email = cart.email ? normalizeEmail(cart.email) : null;
    const mobile = cart.mobile ? normalizePhone(cart.mobile) : null;
    const customer = await this.matchCustomer(tenantId, email, mobile);

    return this.prisma.abandonedCart.upsert({
      where: {
        tenantId_externalId: { tenantId, externalId: cart.externalId },
      },
      update: {
        email,
        mobile,
        customerId: customer?.id,
        cartTotal: BigInt(cart.cartTotal),
        itemCount: cart.itemCount ?? 0,
        abandonedAt: new Date(cart.abandonedAt),
        raw: cart.raw as Prisma.InputJsonValue | undefined,
      },
      create: {
        tenantId,
        externalId: cart.externalId,
        email,
        mobile,
        customerId: customer?.id,
        cartTotal: BigInt(cart.cartTotal),
        itemCount: cart.itemCount ?? 0,
        abandonedAt: new Date(cart.abandonedAt),
        raw: cart.raw as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async upsertOrder(
    tenantId: string,
    order: {
      externalId: string;
      orderNumber?: string;
      email?: string;
      mobile?: string;
      financialStatus?: string;
      fulfillmentStatus?: string;
      currency?: string;
      subtotal: bigint | number | string;
      discountTotal?: bigint | number | string;
      taxTotal?: bigint | number | string;
      shippingTotal?: bigint | number | string;
      grandTotal: bigint | number | string;
      placedAt?: string | Date | null;
      lines: Array<{
        sku?: string;
        title: string;
        qty: number;
        unitPrice: bigint | number | string;
        productExternalId?: string;
      }>;
      raw?: unknown;
    },
  ) {
    const email = order.email ? normalizeEmail(order.email) : null;
    const mobile = order.mobile ? normalizePhone(order.mobile) : null;
    const existing = await this.prisma.ecommerceOrder.findUnique({
      where: {
        tenantId_externalId: { tenantId, externalId: order.externalId },
      },
    });

    const customer = await this.ensureCustomerFromOrder(tenantId, {
      email,
      mobile,
      firstName: undefined,
      lastName: undefined,
    });

    const grandTotal = BigInt(order.grandTotal);

    const saved = await this.prisma.$transaction(async (tx) => {
      const row = existing
        ? await tx.ecommerceOrder.update({
            where: { id: existing.id },
            data: {
              orderNumber: order.orderNumber,
              email,
              mobile,
              customerId: customer.id,
              financialStatus: order.financialStatus,
              fulfillmentStatus: order.fulfillmentStatus,
              currency: order.currency ?? 'INR',
              subtotal: BigInt(order.subtotal),
              discountTotal: BigInt(order.discountTotal ?? 0),
              taxTotal: BigInt(order.taxTotal ?? 0),
              shippingTotal: BigInt(order.shippingTotal ?? 0),
              grandTotal,
              placedAt: order.placedAt ? new Date(order.placedAt) : null,
              raw: order.raw as Prisma.InputJsonValue | undefined,
            },
          })
        : await tx.ecommerceOrder.create({
            data: {
              tenantId,
              externalId: order.externalId,
              orderNumber: order.orderNumber,
              email,
              mobile,
              customerId: customer.id,
              financialStatus: order.financialStatus,
              fulfillmentStatus: order.fulfillmentStatus,
              currency: order.currency ?? 'INR',
              subtotal: BigInt(order.subtotal),
              discountTotal: BigInt(order.discountTotal ?? 0),
              taxTotal: BigInt(order.taxTotal ?? 0),
              shippingTotal: BigInt(order.shippingTotal ?? 0),
              grandTotal,
              placedAt: order.placedAt ? new Date(order.placedAt) : new Date(),
              raw: order.raw as Prisma.InputJsonValue | undefined,
            },
          });

      if (existing) {
        await tx.ecommerceOrderLine.deleteMany({ where: { orderId: row.id } });
      }

      for (const line of order.lines) {
        let productId: string | undefined;
        if (line.productExternalId) {
          const product = await tx.product.findUnique({
            where: {
              tenantId_externalId: {
                tenantId,
                externalId: line.productExternalId,
              },
            },
          });
          productId = product?.id;
        }
        const unitPrice = BigInt(line.unitPrice);
        await tx.ecommerceOrderLine.create({
          data: {
            tenantId,
            orderId: row.id,
            productId,
            sku: line.sku,
            title: line.title,
            qty: line.qty,
            unitPrice,
            lineTotal: unitPrice * BigInt(line.qty),
          },
        });
      }

      if (!existing) {
        await tx.customer.update({
          where: { id: customer.id },
          data: { lifetimeValue: { increment: grandTotal } },
        });

        const day = new Date();
        const periodStart = new Date(
          Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()),
        );
        const kpi = await tx.kpiSnapshot.findFirst({
          where: {
            tenantId,
            metric: 'revenue_online',
            grain: 'day',
            periodStart,
            locationId: null,
          },
        });
        if (kpi) {
          await tx.kpiSnapshot.update({
            where: { id: kpi.id },
            data: { valueInt: { increment: grandTotal } },
          });
        } else {
          await tx.kpiSnapshot.create({
            data: {
              tenantId,
              metric: 'revenue_online',
              grain: 'day',
              periodStart,
              valueInt: grandTotal,
              valueNum: null,
            },
          });
        }

        const warehouse = await this.ensureOnlineWarehouse(tx, tenantId);
        for (const line of order.lines) {
          if (!line.sku) continue;
          let stock = await tx.stockItem.findUnique({
            where: {
              warehouseId_sku: { warehouseId: warehouse.id, sku: line.sku },
            },
          });
          if (!stock) {
            stock = await tx.stockItem.create({
              data: {
                tenantId,
                warehouseId: warehouse.id,
                sku: line.sku,
                title: line.title,
                onHand: 0,
                reorderPoint: 2,
              },
            });
          }
          await tx.stockItem.update({
            where: { id: stock.id },
            data: { onHand: { decrement: line.qty } },
          });
          await tx.stockMovement.create({
            data: {
              tenantId,
              warehouseId: warehouse.id,
              stockItemId: stock.id,
              sku: line.sku,
              qtyDelta: -line.qty,
              reason: 'sale',
              referenceType: 'ecommerce_order',
              referenceId: row.id,
              occurredAt: row.placedAt ?? new Date(),
            },
          });
        }

        await this.ledger.postSale({
          tenantId,
          amount: grandTotal,
          occurredAt: row.placedAt ?? new Date(),
          referenceType: 'ecommerce_order',
          referenceId: row.id,
          memo: `Shopify order ${order.orderNumber ?? order.externalId}`,
          channel: 'online',
          tx,
        });
      }

      return row;
    });

    if (!existing) {
      const payload = {
        orderId: saved.id,
        orderNumber: order.orderNumber ?? order.externalId,
        amount: BigInt(order.grandTotal).toString(),
        customerId: customer.id,
        customerName:
          [customer.firstName, customer.lastName].filter(Boolean).join(' ') ||
          'Customer',
        customerMobile: customer.mobile,
        customerEmail: customer.email,
        channel: 'online',
      };
      await this.automation
        .dispatchEvent({
          tenantId,
          triggerType: 'OrderSynced',
          payload,
        })
        .catch(() => undefined);
      await this.automation
        .dispatchEvent({
          tenantId,
          triggerType: 'CustomerPurchased',
          payload,
        })
        .catch(() => undefined);
    }

    return saved;
  }

  private async ensureOnlineWarehouse(
    tx: Prisma.TransactionClient,
    tenantId: string,
  ) {
    const code = 'WH-ONLINE';
    const existing = await tx.warehouse.findUnique({
      where: { tenantId_code: { tenantId, code } },
    });
    if (existing) return existing;
    return tx.warehouse.create({
      data: {
        tenantId,
        code,
        name: 'Online Fulfillment',
      },
    });
  }

  private async matchCustomer(
    tenantId: string,
    email: string | null,
    mobile: string | null,
  ) {
    if (mobile) {
      const byMobile = await this.prisma.customer.findFirst({
        where: { tenantId, mobile, deletedAt: null },
      });
      if (byMobile) return byMobile;
    }
    if (email) {
      const byEmail = await this.prisma.customer.findFirst({
        where: { tenantId, email, deletedAt: null },
      });
      if (byEmail) return byEmail;
    }
    return null;
  }

  private async ensureCustomerFromOrder(
    tenantId: string,
    input: {
      email: string | null;
      mobile: string | null;
      firstName?: string;
      lastName?: string;
    },
  ) {
    const existing = await this.matchCustomer(tenantId, input.email, input.mobile);
    if (existing) return existing;

    if (!input.email && !input.mobile) {
      return this.prisma.customer.create({
        data: {
          tenantId,
          firstName: input.firstName ?? 'Shopify',
          lastName: input.lastName ?? 'Guest',
          metadata: { source: 'shopify' },
        },
      });
    }

    return this.prisma.customer.create({
      data: {
        tenantId,
        email: input.email,
        mobile: input.mobile,
        firstName: input.firstName ?? null,
        lastName: input.lastName ?? null,
        metadata: { source: 'shopify' },
      },
    });
  }
}

function normalizeProductPayload(payload: Record<string, unknown>) {
  const variants = Array.isArray(payload.variants) ? payload.variants : [];
  return {
    externalId: String(payload.id),
    title: String(payload.title ?? 'Untitled'),
    handle: payload.handle ? String(payload.handle) : undefined,
    status: payload.status ? String(payload.status) : 'active',
    vendor: payload.vendor ? String(payload.vendor) : undefined,
    productType: payload.product_type ? String(payload.product_type) : undefined,
    tags:
      typeof payload.tags === 'string'
        ? payload.tags.split(',').map((t) => t.trim()).filter(Boolean)
        : [],
    images: payload.images,
    variants: variants.map((v) => {
      const row = v as Record<string, unknown>;
      return {
        externalId: String(row.id),
        sku: row.sku ? String(row.sku) : undefined,
        barcode: row.barcode ? String(row.barcode) : undefined,
        title: row.title ? String(row.title) : undefined,
        price: Math.round(Number(row.price ?? 0) * 100),
        compareAtPrice: row.compare_at_price
          ? Math.round(Number(row.compare_at_price) * 100)
          : null,
        inventoryQty: Number(row.inventory_quantity ?? 0),
      };
    }),
  };
}

function normalizeOrderPayload(payload: Record<string, unknown>) {
  const lineItems = Array.isArray(payload.line_items) ? payload.line_items : [];
  return {
    externalId: String(payload.id),
    orderNumber: payload.name ? String(payload.name) : String(payload.order_number ?? ''),
    email: payload.email ? String(payload.email) : undefined,
    mobile: payload.phone ? String(payload.phone) : undefined,
    financialStatus: payload.financial_status
      ? String(payload.financial_status)
      : undefined,
    fulfillmentStatus: payload.fulfillment_status
      ? String(payload.fulfillment_status)
      : undefined,
    currency: payload.currency ? String(payload.currency) : 'INR',
    subtotal: Math.round(Number(payload.subtotal_price ?? 0) * 100),
    discountTotal: Math.round(Number(payload.total_discounts ?? 0) * 100),
    taxTotal: Math.round(Number(payload.total_tax ?? 0) * 100),
    shippingTotal: 0,
    grandTotal: Math.round(Number(payload.total_price ?? 0) * 100),
    placedAt: payload.created_at ? String(payload.created_at) : new Date().toISOString(),
    lines: lineItems.map((l) => {
      const row = l as Record<string, unknown>;
      return {
        sku: row.sku ? String(row.sku) : undefined,
        title: String(row.title ?? 'Item'),
        qty: Number(row.quantity ?? 1),
        unitPrice: Math.round(Number(row.price ?? 0) * 100),
        productExternalId: row.product_id ? String(row.product_id) : undefined,
      };
    }),
    raw: payload,
  };
}

function normalizeCheckoutPayload(payload: Record<string, unknown>) {
  const lineItems = Array.isArray(payload.line_items) ? payload.line_items : [];
  return {
    externalId: String(payload.id ?? payload.token ?? Date.now()),
    email: payload.email ? String(payload.email) : undefined,
    mobile: payload.phone ? String(payload.phone) : undefined,
    cartTotal: Math.round(Number(payload.total_price ?? 0) * 100),
    itemCount: lineItems.length,
    abandonedAt: payload.updated_at
      ? String(payload.updated_at)
      : new Date().toISOString(),
    raw: payload,
  };
}

function normalizeCouponPayload(payload: Record<string, unknown>) {
  return {
    externalId: String(payload.id),
    code: String(payload.code ?? payload.title ?? `CODE-${payload.id}`),
    title: payload.title ? String(payload.title) : undefined,
    discountType:
      payload.value_type === 'percentage' ? 'percentage' : 'fixed_amount',
    value:
      payload.value_type === 'percentage'
        ? Math.round(Number(payload.value ?? 0))
        : Math.round(Math.abs(Number(payload.value ?? 0)) * 100),
    status: payload.status ? String(payload.status) : 'active',
  };
}
