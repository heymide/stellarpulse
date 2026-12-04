import { PrismaClient } from '@prisma/client';
import { Queue, Worker } from 'bullmq';
import { WebhookDeliverer } from './webhook-deliverer';
import { DeliveryStatus } from '@stellarpulse/shared';

export interface RetryProcessorConfig {
  prisma: PrismaClient;
  webhookQueue: Queue;
  deliverer: WebhookDeliverer;
  concurrency: number;
}

export class RetryProcessor {
  private prisma: PrismaClient;
  private webhookQueue: Queue;
  private deliverer: WebhookDeliverer;
  private worker: Worker | null = null;
  private concurrency: number;
  private isRunning = false;

  constructor(config: RetryProcessorConfig) {
    this.prisma = config.prisma;
    this.webhookQueue = config.webhookQueue;
    this.deliverer = config.deliverer;
    this.concurrency = config.concurrency;
  }

  async start(): Promise<void> {
    if (this.isRunning) return;

    this.worker = new Worker('webhook-delivery', async (job) => {
      return this.deliverer.deliver(job);
    }, {
      concurrency: this.concurrency,
      connection: (this.webhookQueue as any).opts.connection,
    });

    this.worker.on('completed', (job) => {
      console.log(`Webhook delivery completed: ${job.id}`);
    });

    this.worker.on('failed', (job, err) => {
      console.error(`Webhook delivery failed: ${job?.id}`, err);
    });

    this.worker.on('error', (err) => {
      console.error('Webhook worker error:', err);
    });

    this.isRunning = true;
    console.log('Retry processor started');
  }

  async stop(): Promise<void> {
    if (!this.isRunning || !this.worker) return;

    await this.worker.close();
    this.worker = null;
    this.isRunning = false;
    console.log('Retry processor stopped');
  }

  async processRetries(): Promise<{ processed: number; requeued: number }> {
    const now = new Date();

    const pendingDeliveries = await this.prisma.webhookDelivery.findMany({
      where: {
        status: 'PENDING',
        nextRetryAt: { lte: now },
      },
      take: 100,
      orderBy: { nextRetryAt: 'asc' },
    });

    let requeued = 0;

    for (const delivery of pendingDeliveries) {
      await this.webhookQueue.add('deliver-webhook', {
        deliveryId: delivery.deliveryId,
        subscriptionId: delivery.subscriptionId,
        eventId: delivery.eventId,
      }, {
        attempts: delivery.maxAttempts - delivery.attempts,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: 100,
        removeOnFail: 50,
      });
      requeued++;
    }

    return { processed: pendingDeliveries.length, requeued };
  }

  async getDeadLetterCount(): Promise<number> {
    return this.prisma.webhookDelivery.count({
      where: { status: 'DEAD_LETTER' },
    });
  }

  async getPendingCount(): Promise<number> {
    return this.prisma.webhookDelivery.count({
      where: { status: 'PENDING' },
    });
  }

  async getDeliveredCount(since?: Date): Promise<number> {
    return this.prisma.webhookDelivery.count({
      where: {
        status: 'DELIVERED',
        ...(since ? { completedAt: { gte: since } } : {}),
      },
    });
  }

  async getFailedCount(since?: Date): Promise<number> {
    return this.prisma.webhookDelivery.count({
      where: {
        status: 'DEAD_LETTER',
        ...(since ? { completedAt: { gte: since } } : {}),
      },
    });
  }

  isActive(): boolean {
    return this.isRunning;
  }
}

export function createRetryProcessor(config: RetryProcessorConfig): RetryProcessor {
  return new RetryProcessor(config);
}