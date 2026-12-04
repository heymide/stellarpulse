import { PrismaClient } from '@prisma/client';
import { IndexerConfig, IndexerState, IndexedEventInput, IndexerSubscription } from './types';
export declare class HorizonIndexer {
    private config;
    private prisma;
    private state;
    private subscriptions;
    private eventProcessor?;
    private stopSignal;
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
    private processOperation;
    private classifyOperation;
    private getEventStatus;
    private buildEventData;
    private persistEvent;
    private getCursorForLedger;
    private sleep;
    backfill(fromLedger: bigint, toLedger: bigint): Promise<{
        processed: number;
        errors: number;
    }>;
}
export declare function createHorizonIndexer(config: IndexerConfig, prisma: PrismaClient): HorizonIndexer;
//# sourceMappingURL=horizon-indexer.d.ts.map