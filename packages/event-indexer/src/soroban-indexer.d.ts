import { PrismaClient } from '@prisma/client';
import { IndexerConfig, IndexerState, IndexedEventInput, IndexerSubscription } from './types';
export declare class SorobanIndexer {
    private config;
    private prisma;
    private state;
    private subscriptions;
    private eventProcessor?;
    private stopSignal;
    private contractFilters;
    constructor(config: IndexerConfig, prisma: PrismaClient);
    setEventProcessor(processor: (event: IndexedEventInput) => Promise<void>): void;
    updateSubscriptions(subscriptions: IndexerSubscription[]): void;
    start(): Promise<void>;
    stop(): Promise<void>;
    getState(): IndexerState;
    private loadCheckpoint;
    private saveCheckpoint;
    private runIndexingLoop;
    private indexNewLedgers;
    private indexLedger;
    private processContractEvent;
    private persistEvent;
    private sleep;
    backfill(fromLedger: bigint, toLedger: bigint): Promise<{
        processed: number;
        errors: number;
    }>;
}
export declare function createSorobanIndexer(config: IndexerConfig, prisma: PrismaClient): SorobanIndexer;
//# sourceMappingURL=soroban-indexer.d.ts.map