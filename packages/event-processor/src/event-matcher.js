"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventMatcher = void 0;
exports.createEventMatcher = createEventMatcher;
class EventMatcher {
    prisma;
    subscriptionCache = new Map();
    cacheExpiry = new Map();
    CACHE_TTL_MS = 60000;
    constructor(config) {
        this.prisma = config.prisma;
    }
    async matchEvent(event) {
        const subscriptions = await this.getMatchingSubscriptions(event);
        const results = [];
        for (const sub of subscriptions) {
            const matched = this.evaluateFilters(event, sub.filters);
            if (matched) {
                results.push({ matched: true, subscriptionId: sub.id });
            }
        }
        return results;
    }
    async getMatchingSubscriptions(event) {
        const now = Date.now();
        const cached = this.subscriptionCache.get(event.eventId);
        if (cached && this.cacheExpiry.get(event.eventId) > now) {
            return [cached];
        }
        const subscriptions = await this.prisma.subscription.findMany({
            where: {
                isActive: true,
                eventType: event.eventType,
                network: event.network,
            },
            select: {
                id: true,
                filters: true,
                eventType: true,
                network: true,
            },
        });
        for (const sub of subscriptions) {
            this.subscriptionCache.set(sub.id, {
                filters: sub.filters,
                eventType: sub.eventType,
                network: sub.network,
            });
            this.cacheExpiry.set(sub.id, now + this.CACHE_TTL_MS);
        }
        return subscriptions;
    }
    evaluateFilters(event, filters) {
        if (filters.account && event.sourceAccount !== filters.account) {
            return false;
        }
        if (filters.assetCode && event.assetCode !== filters.assetCode) {
            return false;
        }
        if (filters.assetIssuer && event.assetIssuer !== filters.assetIssuer) {
            return false;
        }
        if (filters.contractId && event.contractId !== filters.contractId) {
            return false;
        }
        if (filters.eventTopic && event.eventTopic !== filters.eventTopic) {
            return false;
        }
        if (filters.successStatus !== undefined && event.status !== (filters.successStatus ? shared_1.EventStatus.SUCCESS : shared_1.EventStatus.FAILED)) {
            return false;
        }
        if (filters.minAmount || filters.maxAmount) {
            const amount = this.extractAmount(event);
            if (amount === null)
                return false;
            const amountValue = parseFloat(amount);
            if (filters.minAmount && amountValue < parseFloat(filters.minAmount)) {
                return false;
            }
            if (filters.maxAmount && amountValue > parseFloat(filters.maxAmount)) {
                return false;
            }
        }
        return true;
    }
    extractAmount(event) {
        if (event.eventData && typeof event.eventData === 'object') {
            const data = event.eventData;
            if (typeof data.amount === 'string')
                return data.amount;
            if (typeof data.startingBalance === 'string')
                return data.startingBalance;
            if (typeof data.limit === 'string')
                return data.limit;
        }
        return null;
    }
    invalidateCache(subscriptionId) {
        if (subscriptionId) {
            this.subscriptionCache.delete(subscriptionId);
            this.cacheExpiry.delete(subscriptionId);
        }
        else {
            this.subscriptionCache.clear();
            this.cacheExpiry.clear();
        }
    }
}
exports.EventMatcher = EventMatcher;
function createEventMatcher(config) {
    return new EventMatcher(config);
}
//# sourceMappingURL=event-matcher.js.map