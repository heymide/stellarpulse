import { PrismaClient } from '@prisma/client';
import { Queue } from 'bullmq';
import { WebhookDeliverer } from './webhook-deliverer';
export interface RetryProcessorConfig {
    prisma: PrismaClient;
    webhookQueue: Queue;
    deliverer: WebhookDeliverer;
    concurrency: number;
}
export declare class RetryProcessor {
    private prisma;
    private webhookQueue;
    private deliverer;
    private worker;
    private concurrency;
    private isRunning;
    constructor(config: RetryProcessorConfig);
    start(): Promise<void>;
    stop(): Promise<void>;
    processRetries(): Promise<{
        processed: number;
        requeued: number;
    }>;
    getDeadLetterCount(): Promise<number>;
    getPendingCount(): Promise<number>;
    getDeliveredCount(since?: Date): Promise<number>;
    getFailedCount(since?: Date): Promise<number>;
    isActive(): boolean;
}
export declare function createRetryProcessor(config: RetryProcessorConfig): RetryProcessor;
//# sourceMappingURL=retry-processor.d.ts.map