import { Network, EventType, EventStatus, SubscriptionFilters } from '@stellarpulse/shared';
import { HorizonClient } from '@stellarpulse/stellar-client';
import { SorobanClient } from '@stellarpulse/stellar-client';
export interface IndexerConfig {
    network: Network;
    horizonClient: HorizonClient;
    sorobanClient: SorobanClient;
    redisUrl: string;
    batchSize: number;
    pollingIntervalMs: number;
    maxRetries: number;
    retryDelayMs: number;
}
export interface IndexerState {
    isRunning: boolean;
    currentLedger: bigint;
    lastProcessedLedger: bigint;
    eventsIndexed: number;
    errors: number;
    lastError?: string;
    startedAt?: Date;
}
export interface IndexedEventInput {
    eventId: string;
    network: Network;
    eventType: EventType;
    ledgerSequence: bigint;
    transactionHash?: string;
    sourceAccount?: string;
    assetCode?: string;
    assetIssuer?: string;
    contractId?: string;
    eventTopic?: string;
    eventData: Record<string, unknown>;
    status: EventStatus;
    rawData: Record<string, unknown>;
}
export interface LedgerCursor {
    network: Network;
    cursor: string;
    ledgerSequence: bigint;
    source: 'horizon' | 'soroban-rpc';
    updatedAt: Date;
}
export interface SubscriptionMatch {
    subscriptionId: string;
    eventId: string;
    matchedAt: Date;
}
export interface IndexerMetrics {
    network: Network;
    eventsProcessed: number;
    eventsMatched: number;
    webhooksQueued: number;
    errors: number;
    lastLedger: bigint;
    lastRunDurationMs: number;
    avgRunDurationMs: number;
}
export type EventProcessorFn = (event: IndexedEventInput) => Promise<void>;
export interface IndexerSubscription {
    id: string;
    eventType: EventType;
    filters: SubscriptionFilters;
}
export interface EventSourceConfig {
    network: Network;
    eventTypes: EventType[];
    enabled: boolean;
}
//# sourceMappingURL=types.d.ts.map