import { HorizonIndexer } from './horizon-indexer';
import { SorobanIndexer } from './soroban-indexer';
import { PrismaClient } from '@prisma/client';
import { Network } from '@stellarpulse/shared';
import { IndexerState } from './types';
export declare class IndexerManager {
    private prisma;
    private horizonIndexers;
    private sorobanIndexers;
    private configs;
    private globalEventProcessor?;
    constructor(prisma: PrismaClient);
    initialize(networks: Network[], redisUrl: string): Promise<void>;
    setGlobalEventProcessor(processor: (event: any) => Promise<void>): void;
    loadSubscriptions(): Promise<void>;
    startAll(): Promise<void>;
    stopAll(): Promise<void>;
    getHorizonIndexer(network: Network): HorizonIndexer | undefined;
    getSorobanIndexer(network: Network): SorobanIndexer | undefined;
    getAllStates(): Map<Network, {
        horizon: IndexerState;
        soroban: IndexerState;
    }>;
    backfill(network: Network, fromLedger: bigint, toLedger: bigint): Promise<{
        horizon: any;
        soroban: any;
    }>;
    refreshSubscriptions(): Promise<void>;
}
export declare function createIndexerManager(prisma: PrismaClient): IndexerManager;
//# sourceMappingURL=indexer-manager.d.ts.map