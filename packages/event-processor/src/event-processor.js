"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventProcessor = void 0;
exports.createEventProcessor = createEventProcessor;
const shared_1 = require("@stellarpulse/shared");
class EventProcessor {
    prisma;
    webhookQueue;
    matcher;
    constructor(config) {
        this.prisma = config.prisma;
        this.webhookQueue = config.webhookQueue;
        this.matcher = config.matcher;
    }
    async processEvent(event) {
        const matches = await this.matcher.matchEvent(event);
        if (matches.length === 0) {
            return {
                eventId: event.eventId,
                matchedSubscriptions: [],
                webhooksQueued: 0,
            };
        }
        const matchedSubscriptionIds = matches.map(m => m.subscriptionId);
        let webhooksQueued = 0;
        for (const subscriptionId of matchedSubscriptionIds) {
            try {
                await this.createWebhookDelivery(event, subscriptionId);
                webhooksQueued++;
            }
            catch (error) {
                console.error(`Failed to queue webhook for subscription ${subscriptionId}:`, error);
            }
        }
        await this.prisma.subscriptionEvent.createMany({
            data: matchedSubscriptionIds.map(subId => ({
                subscriptionId: subId,
                eventId: event.eventId,
            })),
            skipDuplicates: true,
        });
        return {
            eventId: event.eventId,
            matchedSubscriptions: matchedSubscriptionIds,
            webhooksQueued,
        };
    }
    async createWebhookDelivery(event, subscriptionId) {
        const subscription = await this.prisma.subscription.findUnique({
            where: { id: subscriptionId },
            select: {
                id: true,
                webhookUrl: true,
                webhookSecret: true,
                retryPolicy: true,
            },
        });
        if (!subscription) {
            throw new Error(`Subscription ${subscriptionId} not found`);
        }
        const deliveryId = (0, shared_1.generateDeliveryId)();
        const payload = this.buildWebhookPayload(event);
        const payloadString = JSON.stringify(payload);
        const signature = subscription.webhookSecret
            ? this.generateSignature(payloadString, subscription.webhookSecret)
            : undefined;
        const retryPolicy = subscription.retryPolicy ?? {};
        const maxAttempts = retryPolicy.maxAttempts ?? 5;
        await this.prisma.webhookDelivery.create({
            data: {
                deliveryId,
                subscriptionId,
                eventId: event.eventId,
                url: subscription.webhookUrl,
                payload,
                signature,
                status: 'PENDING',
                maxAttempts,
                nextRetryAt: new Date(),
            },
        });
        await this.webhookQueue.add('deliver-webhook', {
            deliveryId,
            subscriptionId,
            eventId: event.eventId,
        }, {
            attempts: maxAttempts,
            backoff: {
                type: 'exponential',
                delay: 1000,
            },
            removeOnComplete: 100,
            removeOnFail: 50,
        });
    }
    buildWebhookPayload(event) {
        return {
            eventId: event.eventId,
            eventType: event.eventType,
            network: event.network,
            transactionHash: event.transactionHash,
            ledgerSequence: event.ledgerSequence.toString(),
            sourceAccount: event.sourceAccount,
            assetCode: event.assetCode,
            assetIssuer: event.assetIssuer,
            contractId: event.contractId,
            eventTopic: event.eventTopic,
            timestamp: event.createdAt.toISOString(),
            data: event.eventData,
        };
    }
    generateSignature(payload, secret) {
        const crypto = require('crypto');
        return crypto.createHash('sha256').update(`${payload}.${secret}`).digest('hex');
    }
    async reprocessEvent(eventId) {
        const event = await this.prisma.indexedEvent.findUnique({
            where: { eventId },
        });
        if (!event) {
            throw new Error(`Event ${eventId} not found`);
        }
        return this.processEvent(event);
    }
    async reprocessSubscriptionEvents(subscriptionId, fromDate) {
        const where = { subscriptionId };
        if (fromDate) {
            where.matchedAt = { gte: fromDate };
        }
        const subscriptionEvents = await this.prisma.subscriptionEvent.findMany({
            where,
            include: { event: true },
            take: 1000,
        });
        let processed = 0;
        let queued = 0;
        for (const se of subscriptionEvents) {
            if (se.event) {
                const result = await this.processEvent(se.event);
                processed++;
                queued += result.webhooksQueued;
            }
        }
        return { processed, queued };
    }
}
exports.EventProcessor = EventProcessor;
function createEventProcessor(config) {
    return new EventProcessor(config);
}
//# sourceMappingURL=event-processor.js.map