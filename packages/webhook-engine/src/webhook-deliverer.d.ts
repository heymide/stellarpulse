import { PrismaClient } from '@prisma/client';
import { Job } from 'bullmq';
import { AttemptStatus } from '@stellarpulse/shared';
export interface WebhookDelivererConfig {
    prisma: PrismaClient;
    defaultTimeoutMs: number;
    maxResponseSize: number;
}
export interface DeliveryJobData {
    deliveryId: string;
    subscriptionId: string;
    eventId: string;
}
export interface DeliveryResult {
    success: boolean;
    responseCode?: number;
    responseBody?: string;
    errorMessage?: string;
    durationMs: number;
    attemptStatus: AttemptStatus;
}
export declare class WebhookDeliverer {
    private prisma;
    private defaultTimeoutMs;
    private maxResponseSize;
    constructor(config: WebhookDelivererConfig);
    deliver(job: Job<DeliveryJobData>): Promise<DeliveryResult>;
    private recordAttempt;
    private getMaxAttempts;
    private markDelivered;
    private scheduleRetry;
    private markDeadLetter;
    private truncateResponse;
    retryDelivery(deliveryId: string): Promise<DeliveryResult>;
}
export declare function createWebhookDeliverer(config: WebhookDelivererConfig): WebhookDeliverer;
//# sourceMappingURL=webhook-deliverer.d.ts.map