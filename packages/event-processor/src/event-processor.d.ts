import { PrismaClient } from '@prisma/client';
import { Queue } from 'bullmq';
import { IndexedEventData } from '@stellarpulse/shared';
import { EventMatcher } from './event-matcher';
export interface EventProcessorConfig {
    prisma: PrismaClient;
    webhookQueue: Queue;
    matcher: EventMatcher;
}
export interface ProcessedEventResult {
    eventId: string;
    matchedSubscriptions: string[];
    webhooksQueued: number;
}
export declare class EventProcessor {
    private prisma;
    private webhookQueue;
    private matcher;
    constructor(config: EventProcessorConfig);
    processEvent(event: IndexedEventData): Promise<ProcessedEventResult>;
    private createWebhookDelivery;
    private buildWebhookPayload;
    private generateSignature;
    reprocessEvent(eventId: string): Promise<ProcessedEventResult>;
    reprocessSubscriptionEvents(subscriptionId: string, fromDate?: Date): Promise<{
        processed: number;
        queued: number;
    }>;
}
export declare function createEventProcessor(config: EventProcessorConfig): EventProcessor;
//# sourceMappingURL=event-processor.d.ts.map