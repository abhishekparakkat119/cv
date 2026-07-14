import { Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@parakkat/domain';
import { Prisma } from '@parakkat/database';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditService } from '../../audit/application/audit.service';
import { NotificationsService } from '../../notifications/application/notifications.service';
import { BUILT_IN_RECIPES, type WorkflowGraph } from './recipes';

@Injectable()
export class AutomationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  listRecipes() {
    return BUILT_IN_RECIPES.map((r) => ({
      code: r.code,
      name: r.name,
      description: r.description,
      triggerType: r.triggerType,
      nodeCount: r.graph.nodes.length,
    }));
  }

  async listWorkflows(tenantId: string) {
    return this.prisma.workflowDefinition.findMany({
      where: { tenantId },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createWorkflow(input: {
    tenantId: string;
    actorUserId: string;
    name: string;
    description?: string;
    triggerType: string;
    graph: WorkflowGraph;
    recipeCode?: string;
  }) {
    if (!input.name?.trim()) throw new ValidationError('name is required');
    if (!input.triggerType?.trim()) {
      throw new ValidationError('triggerType is required');
    }
    validateGraph(input.graph);
    const wf = await this.prisma.workflowDefinition.create({
      data: {
        tenantId: input.tenantId,
        name: input.name.trim(),
        description: input.description,
        triggerType: input.triggerType.trim(),
        graph: input.graph as unknown as Prisma.InputJsonValue,
        recipeCode: input.recipeCode,
        status: 'draft',
      },
    });
    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'automation.workflow.created',
      entityType: 'workflow_definition',
      entityId: wf.id,
      after: { name: wf.name, triggerType: wf.triggerType },
    });
    return wf;
  }

  async installRecipe(input: {
    tenantId: string;
    actorUserId: string;
    recipeCode: string;
  }) {
    const recipe = BUILT_IN_RECIPES.find((r) => r.code === input.recipeCode);
    if (!recipe) throw new NotFoundError('Recipe not found');
    const existing = await this.prisma.workflowDefinition.findFirst({
      where: { tenantId: input.tenantId, recipeCode: recipe.code },
    });
    if (existing) return existing;
    return this.createWorkflow({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      name: recipe.name,
      description: recipe.description,
      triggerType: recipe.triggerType,
      graph: recipe.graph,
      recipeCode: recipe.code,
    });
  }

  async publish(input: {
    tenantId: string;
    actorUserId: string;
    workflowId: string;
  }) {
    const wf = await this.prisma.workflowDefinition.findFirst({
      where: { id: input.workflowId, tenantId: input.tenantId },
    });
    if (!wf) throw new NotFoundError('Workflow not found');
    validateGraph(wf.graph as unknown as WorkflowGraph);
    const updated = await this.prisma.workflowDefinition.update({
      where: { id: wf.id },
      data: { status: 'published', version: { increment: 1 } },
    });
    await this.audit.record({
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: 'automation.workflow.published',
      entityType: 'workflow_definition',
      entityId: wf.id,
      after: { status: 'published', version: updated.version },
    });
    return updated;
  }

  async listRuns(tenantId: string, workflowId?: string) {
    return this.prisma.workflowRun.findMany({
      where: {
        tenantId,
        ...(workflowId ? { definitionId: workflowId } : {}),
      },
      orderBy: { startedAt: 'desc' },
      take: 50,
      include: {
        definition: { select: { id: true, name: true, triggerType: true } },
      },
    });
  }

  async testRun(input: {
    tenantId: string;
    actorUserId: string;
    workflowId: string;
    payload?: Record<string, unknown>;
  }) {
    const wf = await this.prisma.workflowDefinition.findFirst({
      where: { id: input.workflowId, tenantId: input.tenantId },
    });
    if (!wf) throw new NotFoundError('Workflow not found');
    return this.execute({
      tenantId: input.tenantId,
      definitionId: wf.id,
      graph: wf.graph as unknown as WorkflowGraph,
      payload: {
        ...(input.payload ?? {}),
        _test: true,
        customerName: (input.payload?.customerName as string) ?? 'Test Customer',
        customerMobile:
          (input.payload?.customerMobile as string) ?? '+919876543210',
        customerEmail:
          (input.payload?.customerEmail as string) ?? 'test@example.com',
        amount: (input.payload?.amount as string) ?? '18500000',
      },
      skipDelays: true,
      actorUserId: input.actorUserId,
    });
  }

  /** Fire all published workflows for a domain event. */
  async dispatchEvent(input: {
    tenantId: string;
    triggerType: string;
    payload: Record<string, unknown>;
  }) {
    const workflows = await this.prisma.workflowDefinition.findMany({
      where: {
        tenantId: input.tenantId,
        status: 'published',
        triggerType: input.triggerType,
      },
    });
    const runs = [];
    for (const wf of workflows) {
      runs.push(
        await this.execute({
          tenantId: input.tenantId,
          definitionId: wf.id,
          graph: wf.graph as unknown as WorkflowGraph,
          payload: input.payload,
          skipDelays: true,
        }),
      );
    }
    return { triggerType: input.triggerType, runs };
  }

  async execute(input: {
    tenantId: string;
    definitionId: string;
    graph: WorkflowGraph;
    payload: Record<string, unknown>;
    skipDelays?: boolean;
    actorUserId?: string;
  }) {
    validateGraph(input.graph);
    const startedAt = new Date();
    const run = await this.prisma.workflowRun.create({
      data: {
        tenantId: input.tenantId,
        definitionId: input.definitionId,
        status: 'running',
        triggerPayload: input.payload as Prisma.InputJsonValue,
        startedAt,
        engine: 'inline_saga',
      },
    });

    const stepResults: Array<Record<string, unknown>> = [];
    try {
      const order = topologicalOrder(input.graph);
      for (const nodeId of order) {
        const node = input.graph.nodes.find((n) => n.id === nodeId)!;
        const result = await this.runNode(node, {
          tenantId: input.tenantId,
          payload: input.payload,
          skipDelays: input.skipDelays ?? false,
        });
        stepResults.push({ nodeId, type: node.type, ...result });
      }

      const finished = await this.prisma.workflowRun.update({
        where: { id: run.id },
        data: {
          status: 'succeeded',
          stepResults: stepResults as unknown as Prisma.InputJsonValue,
          finishedAt: new Date(),
        },
      });
      return finished;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return this.prisma.workflowRun.update({
        where: { id: run.id },
        data: {
          status: 'failed',
          error: message,
          stepResults: stepResults as unknown as Prisma.InputJsonValue,
          finishedAt: new Date(),
        },
      });
    }
  }

  private async runNode(
    node: WorkflowGraph['nodes'][number],
    ctx: {
      tenantId: string;
      payload: Record<string, unknown>;
      skipDelays: boolean;
    },
  ) {
    const cfg = node.config ?? {};
    switch (node.type) {
      case 'trigger':
        return { status: 'ok', event: cfg.event ?? null };
      case 'delay': {
        const hours = Number(cfg.hours ?? 0);
        if (ctx.skipDelays || hours <= 0) {
          return { status: 'ok', delayedHours: hours, mode: 'inline_skip' };
        }
        // Short real delay only for tiny waits (seconds) — hours wait via Temporal later
        return { status: 'ok', delayedHours: hours, mode: 'recorded' };
      }
      case 'send_notification': {
        const channel = String(cfg.channel ?? 'email');
        const templateCode = String(cfg.templateCode ?? '');
        const to =
          channel === 'email'
            ? String(ctx.payload.customerEmail ?? ctx.payload.email ?? 'ops@parakkat.os')
            : channel === 'slack'
              ? String(ctx.payload.slackChannel ?? '#ops')
              : channel === 'push'
                ? String(ctx.payload.deviceToken ?? 'device:demo')
                : String(
                    ctx.payload.customerMobile ??
                      ctx.payload.mobile ??
                      '+919999999999',
                  );
        const dispatch = await this.notifications.send({
          tenantId: ctx.tenantId,
          channel,
          to,
          templateCode: templateCode || undefined,
          body: templateCode
            ? undefined
            : `Automation step ${node.id} for {{customerName}}`,
          vars: {
            customerName: String(ctx.payload.customerName ?? 'Guest'),
            amount: String(ctx.payload.amount ?? ''),
            orderNumber: String(ctx.payload.orderNumber ?? ''),
          },
          metadata: { workflowNodeId: node.id },
        });
        return {
          status: 'ok',
          dispatchId: dispatch.id,
          channel,
          providerStatus: dispatch.status,
        };
      }
      case 'noop':
        return { status: 'ok' };
      default:
        throw new ValidationError(`Unknown node type: ${node.type}`);
    }
  }
}

function validateGraph(graph: WorkflowGraph) {
  if (!graph?.nodes?.length) throw new ValidationError('graph.nodes required');
  if (!Array.isArray(graph.edges)) throw new ValidationError('graph.edges required');
  const ids = new Set(graph.nodes.map((n) => n.id));
  for (const e of graph.edges) {
    if (!ids.has(e.from) || !ids.has(e.to)) {
      throw new ValidationError('edge references unknown node');
    }
  }
}

function topologicalOrder(graph: WorkflowGraph): string[] {
  const indeg = new Map<string, number>();
  const outs = new Map<string, string[]>();
  for (const n of graph.nodes) {
    indeg.set(n.id, 0);
    outs.set(n.id, []);
  }
  for (const e of graph.edges) {
    indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1);
    outs.get(e.from)!.push(e.to);
  }
  const q = [...indeg.entries()].filter(([, d]) => d === 0).map(([id]) => id);
  const order: string[] = [];
  while (q.length) {
    const id = q.shift()!;
    order.push(id);
    for (const next of outs.get(id) ?? []) {
      const d = (indeg.get(next) ?? 0) - 1;
      indeg.set(next, d);
      if (d === 0) q.push(next);
    }
  }
  if (order.length !== graph.nodes.length) {
    throw new ValidationError('Workflow graph has a cycle');
  }
  return order;
}
