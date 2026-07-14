import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listWarehouses(tenantId: string) {
    return this.prisma.warehouse.findMany({
      where: { tenantId },
      orderBy: { code: 'asc' },
      include: { location: { select: { id: true, code: true, name: true } } },
    });
  }

  async listStock(tenantId: string, warehouseId?: string) {
    const rows = await this.prisma.stockItem.findMany({
      where: {
        tenantId,
        ...(warehouseId ? { warehouseId } : {}),
      },
      include: {
        warehouse: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ sku: 'asc' }],
      take: 200,
    });
    return rows.map((r) => ({
      ...r,
      unitCost: r.unitCost?.toString() ?? null,
      available: r.onHand - r.reserved,
    }));
  }

  async listMovements(tenantId: string, sku?: string) {
    return this.prisma.stockMovement.findMany({
      where: { tenantId, ...(sku ? { sku } : {}) },
      orderBy: { occurredAt: 'desc' },
      take: 100,
      include: {
        warehouse: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async postMovement(input: {
    tenantId: string;
    actorUserId: string;
    warehouseId: string;
    sku: string;
    title?: string;
    qtyDelta: number;
    reason: string;
    referenceType?: string;
    referenceId?: string;
    unitCost?: string | number;
  }) {
    if (!input.sku?.trim()) throw new ValidationError('sku is required');
    if (!Number.isFinite(input.qtyDelta) || input.qtyDelta === 0) {
      throw new ValidationError('qtyDelta must be non-zero');
    }
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: input.warehouseId, tenantId: input.tenantId },
    });
    if (!warehouse) throw new NotFoundError('Warehouse not found');

    const movement = await this.prisma.$transaction(async (tx) => {
      let stock = await tx.stockItem.findUnique({
        where: {
          warehouseId_sku: {
            warehouseId: input.warehouseId,
            sku: input.sku.trim(),
          },
        },
      });
      if (!stock) {
        stock = await tx.stockItem.create({
          data: {
            tenantId: input.tenantId,
            warehouseId: input.warehouseId,
            sku: input.sku.trim(),
            title: input.title,
            onHand: 0,
            reorderPoint: 2,
            unitCost: input.unitCost !== undefined ? BigInt(input.unitCost) : null,
          },
        });
      }

      const updated = await tx.stockItem.update({
        where: { id: stock.id },
        data: {
          onHand: { increment: input.qtyDelta },
          ...(input.qtyDelta > 0
            ? {
                lastReceivedAt: new Date(),
                ...(input.unitCost !== undefined
                  ? { unitCost: BigInt(input.unitCost) }
                  : {}),
              }
            : {}),
          ...(input.title ? { title: input.title } : {}),
        },
      });

      return tx.stockMovement.create({
        data: {
          tenantId: input.tenantId,
          warehouseId: input.warehouseId,
          stockItemId: updated.id,
          sku: updated.sku,
          qtyDelta: input.qtyDelta,
          reason: input.reason,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          occurredAt: new Date(),
        },
      });
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'inventory.movement.posted',
      entityType: 'stock_movement',
      entityId: movement.id,
      after: movement,
    });

    return movement;
  }

  async listVendors(tenantId: string) {
    return this.prisma.vendor.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  async createVendor(input: {
    tenantId: string;
    actorUserId: string;
    name: string;
    contact?: Record<string, unknown>;
    notes?: string;
  }) {
    if (!input.name?.trim()) throw new ValidationError('name is required');
    const vendor = await this.prisma.vendor.create({
      data: {
        tenantId: input.tenantId,
        name: input.name.trim(),
        contact: input.contact as Prisma.InputJsonValue | undefined,
        notes: input.notes,
      },
    });
    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'inventory.vendor.created',
      entityType: 'vendor',
      entityId: vendor.id,
      after: vendor,
    });
    return vendor;
  }

  async listPurchaseOrders(tenantId: string) {
    const rows = await this.prisma.purchaseOrder.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      include: {
        vendor: { select: { id: true, name: true } },
        warehouse: { select: { id: true, code: true, name: true } },
        lines: true,
      },
      take: 50,
    });
    return rows.map(serializePo);
  }

  async createPurchaseOrder(input: {
    tenantId: string;
    actorUserId: string;
    vendorId: string;
    warehouseId: string;
    expectedAt?: string;
    notes?: string;
    lines: Array<{
      sku: string;
      title?: string;
      qtyOrdered: number;
      unitCost: string | number;
    }>;
  }) {
    if (!input.lines?.length) throw new ValidationError('At least one line required');
    const vendor = await this.prisma.vendor.findFirst({
      where: { id: input.vendorId, tenantId: input.tenantId },
    });
    if (!vendor) throw new NotFoundError('Vendor not found');
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: input.warehouseId, tenantId: input.tenantId },
    });
    if (!warehouse) throw new NotFoundError('Warehouse not found');

    const normalized = input.lines.map((l) => {
      if (!l.sku?.trim()) throw new ValidationError('Line sku required');
      if (!Number.isFinite(l.qtyOrdered) || l.qtyOrdered <= 0) {
        throw new ValidationError('qtyOrdered must be > 0');
      }
      const unitCost = BigInt(l.unitCost);
      return {
        sku: l.sku.trim(),
        title: l.title,
        qtyOrdered: l.qtyOrdered,
        unitCost,
        lineTotal: unitCost * BigInt(l.qtyOrdered),
      };
    });
    const subtotal = normalized.reduce((s, l) => s + l.lineTotal, 0n);
    const count = await this.prisma.purchaseOrder.count({
      where: { tenantId: input.tenantId },
    });
    const poNumber = `PO-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    const po = await this.prisma.purchaseOrder.create({
      data: {
        tenantId: input.tenantId,
        vendorId: input.vendorId,
        warehouseId: input.warehouseId,
        poNumber,
        status: 'ordered',
        orderedAt: new Date(),
        expectedAt: input.expectedAt ? new Date(input.expectedAt) : null,
        notes: input.notes,
        subtotal,
        grandTotal: subtotal,
        lines: {
          create: normalized.map((l) => ({
            tenantId: input.tenantId,
            sku: l.sku,
            title: l.title,
            qtyOrdered: l.qtyOrdered,
            unitCost: l.unitCost,
            lineTotal: l.lineTotal,
          })),
        },
      },
      include: {
        vendor: { select: { id: true, name: true } },
        warehouse: { select: { id: true, code: true, name: true } },
        lines: true,
      },
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'inventory.po.created',
      entityType: 'purchase_order',
      entityId: po.id,
      after: serializePo(po),
    });

    return serializePo(po);
  }

  async receivePurchaseOrder(input: {
    tenantId: string;
    actorUserId: string;
    purchaseOrderId: string;
  }) {
    const po = await this.prisma.purchaseOrder.findFirst({
      where: { id: input.purchaseOrderId, tenantId: input.tenantId },
      include: { lines: true },
    });
    if (!po) throw new NotFoundError('Purchase order not found');
    if (!po.warehouseId) throw new ValidationError('PO has no warehouse');
    if (po.status === 'received') throw new ValidationError('PO already received');
    if (po.status === 'cancelled') throw new ValidationError('PO cancelled');

    await this.prisma.$transaction(async (tx) => {
      for (const line of po.lines) {
        const remaining = line.qtyOrdered - line.qtyReceived;
        if (remaining <= 0) continue;

        let stock = await tx.stockItem.findUnique({
          where: {
            warehouseId_sku: { warehouseId: po.warehouseId!, sku: line.sku },
          },
        });
        if (!stock) {
          stock = await tx.stockItem.create({
            data: {
              tenantId: input.tenantId,
              warehouseId: po.warehouseId!,
              sku: line.sku,
              title: line.title,
              onHand: 0,
              reorderPoint: 3,
              unitCost: line.unitCost,
            },
          });
        }

        await tx.stockItem.update({
          where: { id: stock.id },
          data: {
            onHand: { increment: remaining },
            unitCost: line.unitCost,
            lastReceivedAt: new Date(),
            title: line.title ?? stock.title,
          },
        });
        await tx.stockMovement.create({
          data: {
            tenantId: input.tenantId,
            warehouseId: po.warehouseId!,
            stockItemId: stock.id,
            sku: line.sku,
            qtyDelta: remaining,
            reason: 'purchase',
            referenceType: 'purchase_order',
            referenceId: po.id,
            occurredAt: new Date(),
          },
        });
        await tx.purchaseOrderLine.update({
          where: { id: line.id },
          data: { qtyReceived: line.qtyOrdered, stockItemId: stock.id },
        });
      }

      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: 'received', receivedAt: new Date() },
      });

      await tx.ledgerEntry.createMany({
        data: [
          {
            tenantId: input.tenantId,
            accountCode: '1300-inventory',
            direction: 'debit',
            amount: po.grandTotal,
            memo: `PO ${po.poNumber}`,
            referenceType: 'purchase_order',
            referenceId: po.id,
            occurredAt: new Date(),
          },
          {
            tenantId: input.tenantId,
            accountCode: '2000-accounts-payable',
            direction: 'credit',
            amount: po.grandTotal,
            memo: `PO ${po.poNumber}`,
            referenceType: 'purchase_order',
            referenceId: po.id,
            occurredAt: new Date(),
          },
        ],
      });
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'inventory.po.received',
      entityType: 'purchase_order',
      entityId: po.id,
      after: { status: 'received' },
    });

    return this.listPurchaseOrders(input.tenantId).then((rows) =>
      rows.find((r) => r.id === po.id),
    );
  }

  async reorderSuggestions(tenantId: string) {
    const rows = await this.prisma.stockItem.findMany({
      where: { tenantId },
      include: { warehouse: { select: { id: true, code: true, name: true } } },
    });
    return rows
      .filter((r) => r.reorderPoint != null && r.onHand <= r.reorderPoint)
      .map((r) => ({
        ...r,
        unitCost: r.unitCost?.toString() ?? null,
        suggestedQty: Math.max((r.reorderPoint ?? 0) * 2 - r.onHand, 1),
        severity: r.onHand <= 0 ? 'stockout' : 'low',
      }))
      .sort((a, b) => a.onHand - b.onHand);
  }

  async ageing(tenantId: string) {
    const now = Date.now();
    const rows = await this.prisma.stockItem.findMany({
      where: { tenantId, onHand: { gt: 0 } },
      include: { warehouse: { select: { code: true, name: true } } },
    });
    const buckets = {
      '0-30': { qty: 0, value: 0 },
      '31-60': { qty: 0, value: 0 },
      '61-90': { qty: 0, value: 0 },
      '90+': { qty: 0, value: 0 },
      unknown: { qty: 0, value: 0 },
    };
    const items = rows.map((r) => {
      const cost = Number(r.unitCost ?? 0);
      const value = cost * r.onHand;
      let bucket: keyof typeof buckets = 'unknown';
      if (r.lastReceivedAt) {
        const days = Math.floor((now - r.lastReceivedAt.getTime()) / 86400000);
        if (days <= 30) bucket = '0-30';
        else if (days <= 60) bucket = '31-60';
        else if (days <= 90) bucket = '61-90';
        else bucket = '90+';
      }
      buckets[bucket].qty += r.onHand;
      buckets[bucket].value += value;
      return {
        id: r.id,
        sku: r.sku,
        title: r.title,
        warehouse: r.warehouse,
        onHand: r.onHand,
        unitCost: r.unitCost?.toString() ?? null,
        lastReceivedAt: r.lastReceivedAt,
        bucket,
        value,
      };
    });
    return { buckets, items };
  }

  async forecast(tenantId: string) {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sales = await this.prisma.stockMovement.findMany({
      where: {
        tenantId,
        reason: 'sale',
        occurredAt: { gte: since },
      },
    });
    const bySku = new Map<string, number>();
    for (const m of sales) {
      bySku.set(m.sku, (bySku.get(m.sku) ?? 0) + Math.abs(m.qtyDelta));
    }
    const stock = await this.prisma.stockItem.findMany({ where: { tenantId } });
    return stock.map((s) => {
      const sold30 = bySku.get(s.sku) ?? 0;
      const daily = sold30 / 30;
      const daysCover = daily > 0 ? Number((s.onHand / daily).toFixed(1)) : null;
      return {
        sku: s.sku,
        title: s.title,
        onHand: s.onHand,
        soldLast30Days: sold30,
        avgDailySales: Number(daily.toFixed(2)),
        daysOfCover: daysCover,
        forecastNote:
          daysCover !== null && daysCover < 14
            ? 'Reorder soon'
            : 'Adequate cover (stub forecast)',
      };
    });
  }
}

function serializePo<
  T extends {
    subtotal: bigint;
    taxTotal: bigint;
    grandTotal: bigint;
    lines: Array<{ unitCost: bigint; lineTotal: bigint }>;
  },
>(po: T) {
  return {
    ...po,
    subtotal: po.subtotal.toString(),
    taxTotal: po.taxTotal.toString(),
    grandTotal: po.grandTotal.toString(),
    lines: po.lines.map((l) => ({
      ...l,
      unitCost: l.unitCost.toString(),
      lineTotal: l.lineTotal.toString(),
    })),
  };
}
