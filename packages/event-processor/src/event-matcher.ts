import { PrismaClient } from '@prisma/client';
import {
  Network,
  EventType,
  SubscriptionFilters,
  EventStatus,
  IndexedEventData,
} from '@stellarpulse/shared';

export interface EventMatcherConfig {
  prisma: PrismaClient;
}

export interface MatchResult {
  matched: boolean;
  subscriptionId: string;
}

export class EventMatcher {
  private prisma: PrismaClient;
  private subscriptionCache: Map<string, { filters: SubscriptionFilters; eventType: EventType; network: Network }> = new Map();
  private cacheExpiry: Map<string, number> = new Map();
  private readonly CACHE_TTL_MS = 60000;

  constructor(config: EventMatcherConfig) {
    this.prisma = config.prisma;
  }

  async matchEvent(event: IndexedEventData): Promise<MatchResult[]> {
    const subscriptions = await this.getMatchingSubscriptions(event);
    const results: MatchResult[] = [];

    for (const sub of subscriptions) {
      const matched = this.evaluateFilters(event, sub.filters);

      if (matched) {
        results.push({ matched: true, subscriptionId: sub.id });
      }
    }

    return results;
  }

  private async getMatchingSubscriptions(event: IndexedEventData): Promise<Array<{
    id: string;
    filters: SubscriptionFilters;
    eventType: EventType;
    network: Network;
  }>> {
    const now = Date.now();

    const cached = this.subscriptionCache.get(event.eventId);
    if (cached && this.cacheExpiry.get(event.eventId)! > now) {
      return [cached] as any;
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
        filters: sub.filters as SubscriptionFilters,
        eventType: sub.eventType,
        network: sub.network,
      });
      this.cacheExpiry.set(sub.id, now + this.CACHE_TTL_MS);
    }

    return subscriptions as any;
  }

  private evaluateFilters(event: IndexedEventData, filters: SubscriptionFilters): boolean {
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

    if (filters.successStatus !== undefined && event.status !== (filters.successStatus ? EventStatus.SUCCESS : EventStatus.FAILED)) {
      return false;
    }

    if (filters.minAmount || filters.maxAmount) {
      const amount = this.extractAmount(event);
      if (amount === null) return false;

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

  private extractAmount(event: IndexedEventData): string | null {
    if (event.eventData && typeof event.eventData === 'object') {
      const data = event.eventData as Record<string, unknown>;
      if (typeof data.amount === 'string') return data.amount;
      if (typeof data.startingBalance === 'string') return data.startingBalance;
      if (typeof data.limit === 'string') return data.limit;
    }
    return null;
  }

  invalidateCache(subscriptionId?: string): void {
    if (subscriptionId) {
      this.subscriptionCache.delete(subscriptionId);
      this.cacheExpiry.delete(subscriptionId);
    } else {
      this.subscriptionCache.clear();
      this.cacheExpiry.clear();
    }
  }
}

export function createEventMatcher(config: EventMatcherConfig): EventMatcher {
  return new EventMatcher(config);
}