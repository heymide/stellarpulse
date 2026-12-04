import { HorizonIndexer } from './horizon-indexer';
import { SorobanIndexer } from './soroban-indexer';
import { PrismaClient } from '@prisma/client';
import { Network, EventType, SubscriptionFilters } from '@stellarpulse/shared';
import { IndexerConfig, IndexerState, IndexerSubscription } from './types';
import { createHorizonClient } from '@stellarpulse/stellar-client';
import { createSorobanClient } from '@stellarpulse/stellar-client';

export class IndexerManager {
  private prisma: PrismaClient;
  private horizonIndexers: Map<Network, HorizonIndexer> = new Map();
  private sorobanIndexers: Map<Network, SorobanIndexer> = new Map();
  private configs: Map<Network, IndexerConfig> = new Map();
  private globalEventProcessor?: (event: any) => Promise<void>;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async initialize(networks: Network[], redisUrl: string): Promise<void> {
    for (const network of networks) {
      const horizonClient = createHorizonClient(network);
      const sorobanClient = createSorobanClient(network);

      const config: IndexerConfig = {
        network,
        horizonClient,
        sorobanClient,
        redisUrl,
        batchSize: 100,
        pollingIntervalMs: 5000,
        maxRetries: 3,
        retryDelayMs: 5000,
      };

      this.configs.set(network, config);

      const horizonIndexer = new HorizonIndexer(config, prisma);
      const sorobanIndexer = new SorobanIndexer(config, prisma);

      if (this.globalEventProcessor) {
        horizonIndexer.setEventProcessor(this.globalEventProcessor);
        sorobanIndexer.setEventProcessor(this.globalEventProcessor);
      }

      this.horizonIndexers.set(network, horizonIndexer);
      this.sorobanIndexers.set(network, sorobanIndexer);
    }
  }

  setGlobalEventProcessor(processor: (event: any) => Promise<void>): void {
    this.globalEventProcessor = processor;
    for (const indexer of this.horizonIndexers.values()) {
      indexer.setEventProcessor(processor);
    }
    for (const indexer of this.sorobanIndexers.values()) {
      indexer.setEventProcessor(processor);
    }
  }

  async loadSubscriptions(): Promise<void> {
    const subscriptions = await this.prisma.subscription.findMany({
      where: { isActive: true },
      select: {
        id: true,
        eventType: true,
        filters: true,
      },
    });

    const byNetwork = new Map<Network, IndexerSubscription[]>();

    for (const sub of subscriptions) {
      const network = sub.filters.network as Network ?? 'TESTNET';
      if (!byNetwork.has(network)) {
        byNetwork.set(network, []);
      }
      byNetwork.get(network)!.push({
        id: sub.id,
        eventType: sub.eventType,
        filters: sub.filters as SubscriptionFilters,
      });
    }

    for (const [network, subs] of byNetwork) {
      const horizonIndexer = this.horizonIndexers.get(network);
      const sorobanIndexer = this.sorobanIndexers.get(network);

      if (horizonIndexer) {
        horizonIndexer.updateSubscriptions(subs.filter(s =>
          s.eventType !== EventType.SOROBAN_CONTRACT_EVENT &&
          s.eventType !== EventType.SOROBAN_CONTRACT_INVOCATION
        ));
      }

      if (sorobanIndexer) {
        sorobanIndexer.updateSubscriptions(subs.filter(s =>
          s.eventType === EventType.SOROBAN_CONTRACT_EVENT ||
          s.eventType === EventType.SOROBAN_CONTRACT_INVOCATION
        ));
      }
    }
  }

  async startAll(): Promise<void> {
    for (const indexer of this.horizonIndexers.values()) {
      await indexer.start();
    }
    for (const indexer of this.sorobanIndexers.values()) {
      await indexer.start();
    }
  }

  async stopAll(): Promise<void> {
    for (const indexer of this.horizonIndexers.values()) {
      await indexer.stop();
    }
    for (const indexer of this.sorobanIndexers.values()) {
      await indexer.stop();
    }
  }

  getHorizonIndexer(network: Network): HorizonIndexer | undefined {
    return this.horizonIndexers.get(network);
  }

  getSorobanIndexer(network: Network): SorobanIndexer | undefined {
    return this.sorobanIndexers.get(network);
  }

  getAllStates(): Map<Network, { horizon: IndexerState; soroban: IndexerState }> {
    const states = new Map();

    for (const network of this.configs.keys()) {
      const horizon = this.horizonIndexers.get(network);
      const soroban = this.sorobanIndexers.get(network);

      states.set(network, {
        horizon: horizon?.getState() ?? { isRunning: false, currentLedger: 0n, lastProcessedLedger: 0n, eventsIndexed: 0, errors: 0 },
        soroban: soroban?.getState() ?? { isRunning: false, currentLedger: 0n, lastProcessedLedger: 0n, eventsIndexed: 0, errors: 0 },
      });
    }

    return states;
  }

  async backfill(network: Network, fromLedger: bigint, toLedger: bigint): Promise<{ horizon: any; soroban: any }> {
    const horizon = this.horizonIndexers.get(network);
    const soroban = this.sorobanIndexers.get(network);

    const results = { horizon: { processed: 0, errors: 0 }, soroban: { processed: 0, errors: 0 } };

    if (horizon) {
      results.horizon = await horizon.backfill(fromLedger, toLedger);
    }

    if (soroban) {
      results.soroban = await soroban.backfill(fromLedger, toLedger);
    }

    return results;
  }

  async refreshSubscriptions(): Promise<void> {
    await this.loadSubscriptions();
  }
}

export function createIndexerManager(prisma: PrismaClient): IndexerManager {
  return new IndexerManager(prisma);
}