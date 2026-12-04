import { PrismaClient } from '@prisma/client';
import { IndexedEventData } from '@stellarpulse/shared';
export interface EventMatcherConfig {
    prisma: PrismaClient;
}
export interface MatchResult {
    matched: boolean;
    subscriptionId: string;
}
export declare class EventMatcher {
    private prisma;
    private subscriptionCache;
    private cacheExpiry;
    private readonly CACHE_TTL_MS;
    constructor(config: EventMatcherConfig);
    matchEvent(event: IndexedEventData): Promise<MatchResult[]>;
    private getMatchingSubscriptions;
    private evaluateFilters;
    private extractAmount;
    invalidateCache(subscriptionId?: string): void;
}
export declare function createEventMatcher(config: EventMatcherConfig): EventMatcher;
//# sourceMappingURL=event-matcher.d.ts.map