"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RetryProcessor = void 0;
exports.createRetryProcessor = createRetryProcessor;
const bullmq_1 = require("bullmq");
class RetryProcessor {
    prisma;
    webhookQueue;
    deliverer;
    worker = null;
    concurrency;
    isRunning = false;
    constructor(config) {
        this.prisma = config.prisma;
        this.webhookQueue = config.webhookQueue;
        this.deliverer = config.deliverer;
        this.concurrency = config.concurrency;
    }
    async start() {
        if (this.isRunning)
            return;
        this.worker = new bullmq_1.Worker('webhook-delivery', async (job) => {
            return this.deliverer.deliver(job);
        }, {
            concurrency: this.concurrency,
            connection: this.webhookQueue.opts.connection,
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
    async stop() {
        if (!this.isRunning || !this.worker)
            return;
        await this.worker.close();
        this.worker = null;
        this.isRunning = false;
        console.log('Retry processor stopped');
    }
    async processRetries() {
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
    async getDeadLetterCount() {
        return this.prisma.webhookDelivery.count({
            where: { status: 'DEAD_LETTER' },
        });
    }
    async getPendingCount() {
        return this.prisma.webhookDelivery.count({
            where: { status: 'PENDING' },
        });
    }
    async getDeliveredCount(since) {
        return this.prisma.webhookDelivery.count({
            where: {
                status: 'DELIVERED',
                ...(since ? { completedAt: { gte: since } } : {}),
            },
        });
    }
    async getFailedCount(since) {
        return this.prisma.webhookDelivery.count({
            where: {
                status: 'DEAD_LETTER',
                ...(since ? { completedAt: { gte: since } } : {}),
            },
        });
    }
    isActive() {
        return this.isRunning;
    }
}
exports.RetryProcessor = RetryProcessor;
function createRetryProcessor(config) {
    return new RetryProcessor(config);
}
//# sourceMappingURL=retry-processor.js.map