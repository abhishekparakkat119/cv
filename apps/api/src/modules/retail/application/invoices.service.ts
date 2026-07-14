import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import { LedgerService } from '../../finance/application/ledger.service';
import { AutomationService } from '../../automation/application/automation.service';
import { ConversionService } from '../../marketing/application/conversion.service';

export type InvoiceLineInput = {
  sku?: string;
  title: string;
  qty: number;
  unitPrice: number | string; // paise
  discount?: number | string;
  tax?: number | string;
  barcode?: string;
};

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly ledger: LedgerService,
    private readonly automation: AutomationService,
    private readonly conversions: ConversionService,
  ) {}

  async list(
    tenantId: string,
    opts: { locationId?: string; from?: string; to?: string } = {},
  ) {
    const rows = await this.prisma.retailInvoice.findMany({
      where: {
        tenantId,
        ...(opts.locationId ? { locationId: opts.locationId } : {}),
        ...(opts.from || opts.to
          ? {
              issuedAt: {
                ...(opts.from ? { gte: new Date(opts.from) } : {}),
                ...(opts.to ? { lte: new Date(opts.to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { issuedAt: 'desc' },
      take: 100,
      include: {
        location: { select: { id: true, code: true, name: true } },
        customer: {
          select: { id: true, firstName: true, lastName: true, mobile: true },
        },
        salesperson: { select: { id: true, name: true } },
        lines: true,
      },
    });
    return rows.map(serializeInvoice);
  }

  async get(tenantId: string, id: string) {
    const invoice = await this.prisma.retailInvoice.findFirst({
      where: { id, tenantId },
      include: {
        location: { select: { id: true, code: true, name: true } },
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            mobile: true,
            lifetimeValue: true,
          },
        },
        salesperson: { select: { id: true, name: true, email: true } },
        lines: true,
      },
    });
    if (!invoice) throw new NotFoundError('Invoice not found');
    return serializeInvoice(invoice);
  }

  async create(input: {
    tenantId: string;
    actorUserId: string;
    locationId: string;
    customerId?: string;
    salespersonId?: string;
    walkInId?: string;
    issuedAt?: string;
    notes?: string;
    lines: InvoiceLineInput[];
  }) {
    if (!input.lines?.length) {
      throw new ValidationError('At least one line item is required');
    }

    const location = await this.prisma.location.findFirst({
      where: { id: input.locationId, tenantId: input.tenantId, deletedAt: null },
    });
    if (!location) throw new NotFoundError('Location not found');

    if (input.customerId) {
      const customer = await this.prisma.customer.findFirst({
        where: {
          id: input.customerId,
          tenantId: input.tenantId,
          deletedAt: null,
        },
      });
      if (!customer) throw new NotFoundError('Customer not found');
    }

    const normalized = input.lines.map((line) => {
      if (!line.title?.trim()) throw new ValidationError('Line title is required');
      if (!Number.isFinite(Number(line.qty)) || Number(line.qty) <= 0) {
        throw new ValidationError('Line qty must be > 0');
      }
      const unitPrice = BigInt(line.unitPrice);
      const discount = BigInt(line.discount ?? 0);
      const tax = BigInt(line.tax ?? 0);
      const qty = Number(line.qty);
      const lineTotal = unitPrice * BigInt(qty) - discount + tax;
      if (lineTotal < 0n) throw new ValidationError('Invalid line total');
      return {
        sku: line.sku,
        title: line.title.trim(),
        qty,
        unitPrice,
        discount,
        tax,
        lineTotal,
        barcode: line.barcode,
      };
    });

    const subtotal = normalized.reduce(
      (sum, l) => sum + l.unitPrice * BigInt(l.qty),
      0n,
    );
    const discountTotal = normalized.reduce((sum, l) => sum + l.discount, 0n);
    const taxTotal = normalized.reduce((sum, l) => sum + l.tax, 0n);
    const grandTotal = subtotal - discountTotal + taxTotal;

    const invoiceNumber = await this.nextInvoiceNumber(input.tenantId);

    const warehouse = await this.ensureStoreWarehouse(
      input.tenantId,
      input.locationId,
      location.name,
      location.code,
    );

    const result = await this.prisma.$transaction(async (tx) => {
      const invoice = await tx.retailInvoice.create({
        data: {
          tenantId: input.tenantId,
          locationId: input.locationId,
          invoiceNumber,
          customerId: input.customerId,
          salespersonId: input.salespersonId ?? input.actorUserId,
          subtotal,
          discountTotal,
          taxTotal,
          grandTotal,
          issuedAt: input.issuedAt ? new Date(input.issuedAt) : new Date(),
          notes: input.notes,
          lines: {
            create: normalized.map((l) => ({
              tenantId: input.tenantId,
              sku: l.sku,
              title: l.title,
              qty: l.qty,
              unitPrice: l.unitPrice,
              discount: l.discount,
              tax: l.tax,
              lineTotal: l.lineTotal,
              barcode: l.barcode,
            })),
          },
        },
        include: { lines: true },
      });

      if (input.customerId) {
        await tx.customer.update({
          where: { id: input.customerId },
          data: { lifetimeValue: { increment: grandTotal } },
        });
      }

      if (input.walkInId) {
        await tx.walkIn.updateMany({
          where: {
            id: input.walkInId,
            tenantId: input.tenantId,
          },
          data: {
            converted: true,
            invoiceId: invoice.id,
            customerId: input.customerId,
          },
        });
      }

      for (const line of normalized) {
        if (!line.sku) continue;
        let stock = await tx.stockItem.findUnique({
          where: {
            warehouseId_sku: { warehouseId: warehouse.id, sku: line.sku },
          },
        });
        if (!stock) {
          stock = await tx.stockItem.create({
            data: {
              tenantId: input.tenantId,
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
            tenantId: input.tenantId,
            warehouseId: warehouse.id,
            stockItemId: stock.id,
            sku: line.sku,
            qtyDelta: -line.qty,
            reason: 'sale',
            referenceType: 'retail_invoice',
            referenceId: invoice.id,
            occurredAt: invoice.issuedAt,
          },
        });
      }

      await this.ledger.postSale({
        tenantId: input.tenantId,
        amount: grandTotal,
        occurredAt: invoice.issuedAt,
        referenceType: 'retail_invoice',
        referenceId: invoice.id,
        memo: `Retail invoice ${invoice.invoiceNumber}`,
        channel: 'offline',
        tx,
      });

      return invoice;
    });

    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'retail.invoice.created',
      entityType: 'retail_invoice',
      entityId: result.id,
      after: serializeInvoice(result),
    });

    const customer = input.customerId
      ? await this.prisma.customer.findFirst({
          where: { id: input.customerId, tenantId: input.tenantId },
        })
      : null;
    const payload = {
      invoiceId: result.id,
      orderNumber: result.invoiceNumber,
      amount: grandTotal.toString(),
      customerId: customer?.id,
      customerName:
        [customer?.firstName, customer?.lastName].filter(Boolean).join(' ') ||
        'Customer',
      customerMobile: customer?.mobile,
      customerEmail: customer?.email,
      channel: 'offline',
    };
    await this.automation
      .dispatchEvent({
        tenantId: input.tenantId,
        triggerType: 'InvoiceIssued',
        payload,
      })
      .catch(() => undefined);
    await this.automation
      .dispatchEvent({
        tenantId: input.tenantId,
        triggerType: 'CustomerPurchased',
        payload,
      })
      .catch(() => undefined);

    await this.conversions
      .emitOfflinePurchase({
        tenantId: input.tenantId,
        customerId: customer?.id,
        invoiceId: result.id,
        value: grandTotal,
        occurredAt: result.issuedAt,
        email: customer?.email,
        mobile: customer?.mobile,
      })
      .catch(() => undefined);

    return this.get(input.tenantId, result.id);
  }

  private async nextInvoiceNumber(tenantId: string) {
    const count = await this.prisma.retailInvoice.count({ where: { tenantId } });
    const year = new Date().getFullYear();
    return `INV-${year}-${String(count + 1).padStart(5, '0')}`;
  }

  private async ensureStoreWarehouse(
    tenantId: string,
    locationId: string,
    locationName: string,
    locationCode: string,
  ) {
    const code = `WH-${locationCode}`;
    const existing = await this.prisma.warehouse.findUnique({
      where: { tenantId_code: { tenantId, code } },
    });
    if (existing) return existing;
    return this.prisma.warehouse.create({
      data: {
        tenantId,
        locationId,
        code,
        name: `${locationName} Floor Stock`,
      },
    });
  }
}

function serializeInvoice(invoice: {
  subtotal: bigint;
  discountTotal: bigint;
  taxTotal: bigint;
  grandTotal: bigint;
  customer?: ({ lifetimeValue?: bigint } & Record<string, unknown>) | null;
  lines?: Array<{
    unitPrice: bigint;
    discount: bigint;
    tax: bigint;
    lineTotal: bigint;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}) {
  return {
    ...invoice,
    subtotal: invoice.subtotal.toString(),
    discountTotal: invoice.discountTotal.toString(),
    taxTotal: invoice.taxTotal.toString(),
    grandTotal: invoice.grandTotal.toString(),
    customer:
      invoice.customer && typeof invoice.customer.lifetimeValue === 'bigint'
        ? {
            ...invoice.customer,
            lifetimeValue: invoice.customer.lifetimeValue.toString(),
          }
        : invoice.customer,
    lines: invoice.lines?.map((l) => ({
      ...l,
      unitPrice: l.unitPrice.toString(),
      discount: l.discount.toString(),
      tax: l.tax.toString(),
      lineTotal: l.lineTotal.toString(),
    })),
  };
}
