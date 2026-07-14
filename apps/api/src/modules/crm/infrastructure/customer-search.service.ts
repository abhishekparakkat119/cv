import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

export type CustomerSearchDoc = {
  id: string;
  tenantId: string;
  firstName?: string | null;
  lastName?: string | null;
  mobile?: string | null;
  email?: string | null;
  notes?: string | null;
};

type MeiliIndex = {
  addDocuments: (docs: CustomerSearchDoc[]) => Promise<unknown>;
  deleteDocument: (id: string) => Promise<unknown>;
  search: (
    q: string,
    opts: { filter: string; limit: number },
  ) => Promise<{ hits: Array<{ id: string }> }>;
  updateFilterableAttributes: (attrs: string[]) => Promise<unknown>;
  updateSearchableAttributes: (attrs: string[]) => Promise<unknown>;
};

type MeiliClient = {
  health: () => Promise<unknown>;
  getIndex: (uid: string) => Promise<MeiliIndex>;
  createIndex: (
    uid: string,
    opts: { primaryKey: string },
  ) => Promise<{ taskUid: number }>;
  waitForTask: (taskUid: number) => Promise<unknown>;
  index: (uid: string) => MeiliIndex;
};

@Injectable()
export class CustomerSearchService implements OnModuleInit {
  private readonly logger = new Logger(CustomerSearchService.name);
  private client: MeiliClient | null = null;
  private ready = false;

  async onModuleInit() {
    const host = process.env.MEILI_HOST;
    if (!host) {
      this.logger.warn('MEILI_HOST not set — using Postgres search fallback');
      return;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const meiliMod = require('meilisearch') as {
        MeiliSearch?: new (opts: { host: string; apiKey?: string }) => MeiliClient;
        default?:
          | (new (opts: { host: string; apiKey?: string }) => MeiliClient)
          | { MeiliSearch: new (opts: { host: string; apiKey?: string }) => MeiliClient };
      };
      const MeiliSearchCtor =
        meiliMod.MeiliSearch ??
        (typeof meiliMod.default === 'function'
          ? meiliMod.default
          : meiliMod.default?.MeiliSearch);
      if (!MeiliSearchCtor) {
        throw new Error('MeiliSearch constructor not found in module export');
      }
      this.client = new MeiliSearchCtor({
        host,
        apiKey: process.env.MEILI_MASTER_KEY,
      });
      await this.client.health();
      const index = await this.ensureIndex();
      await index.updateFilterableAttributes(['tenantId']);
      await index.updateSearchableAttributes([
        'firstName',
        'lastName',
        'mobile',
        'email',
        'notes',
      ]);
      this.ready = true;
      this.logger.log('Meilisearch customer index ready');
    } catch (err) {
      this.logger.warn(
        `Meilisearch unavailable (${err instanceof Error ? err.message : String(err)}) — Postgres fallback`,
      );
      this.client = null;
      this.ready = false;
    }
  }

  isReady() {
    return this.ready;
  }

  private async ensureIndex(): Promise<MeiliIndex> {
    if (!this.client) throw new Error('Meilisearch not configured');
    try {
      return await this.client.getIndex('customers');
    } catch {
      const task = await this.client.createIndex('customers', { primaryKey: 'id' });
      await this.client.waitForTask(task.taskUid);
      return this.client.index('customers');
    }
  }

  async upsertCustomer(doc: CustomerSearchDoc): Promise<void> {
    if (!this.ready || !this.client) return;
    try {
      await this.client.index('customers').addDocuments([doc]);
    } catch (err) {
      this.logger.warn(`Failed to index customer ${doc.id}: ${String(err)}`);
    }
  }

  async removeCustomer(id: string): Promise<void> {
    if (!this.ready || !this.client) return;
    try {
      await this.client.index('customers').deleteDocument(id);
    } catch (err) {
      this.logger.warn(`Failed to remove customer ${id}: ${String(err)}`);
    }
  }

  async search(tenantId: string, q: string, limit = 20): Promise<string[]> {
    if (!this.ready || !this.client || !q.trim()) return [];
    try {
      const result = await this.client.index('customers').search(q, {
        filter: `tenantId = "${tenantId}"`,
        limit,
      });
      return result.hits.map((h) => h.id);
    } catch (err) {
      this.logger.warn(`Meilisearch query failed: ${String(err)}`);
      return [];
    }
  }
}
