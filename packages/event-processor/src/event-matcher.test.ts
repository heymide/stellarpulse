import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventMatcher } from './event-matcher';
import { EventType, EventStatus, Network, SubscriptionFilters, IndexedEventData } from '@stellarpulse/shared';

describe('EventMatcher', () => {
  const mockPrisma = {
    subscription: {
      findMany: vi.fn(),
    },
  };

  let matcher: EventMatcher;

  beforeEach(() => {
    vi.clearAllMocks();
    matcher = new EventMatcher({ prisma: mockPrisma as any });
  });

  const createEvent = (overrides: Partial<IndexedEventData> = {}): IndexedEventData => ({
    eventId: 'evt_test123',
    network: Network.TESTNET,
    eventType: EventType.ASSET_TRANSFER,
    ledgerSequence: 1000000n,
    transactionHash: 'abc123',
    sourceAccount: 'GSOURCE123',
    assetCode: 'USDC',
    assetIssuer: 'GISSUER123',
    contractId: undefined,
    eventTopic: undefined,
    eventData: { amount: '100.0000000', from: 'GSOURCE123', to: 'GDEST123' },
    status: EventStatus.SUCCESS,
    rawData: {},
    createdAt: new Date(),
    ...overrides,
  });

  const createSubscription = (overrides: Partial<{ id: string; filters: SubscriptionFilters; eventType: EventType; network: Network }> = {}) => ({
    id: 'sub_test123',
    eventType: EventType.ASSET_TRANSFER,
    network: Network.TESTNET,
    filters: { assetCode: 'USDC' },
    ...overrides,
  });

  describe('matchEvent', () => {
    it('should match event with matching asset code filter', async () => {
      const event = createEvent({ assetCode: 'USDC' });
      const subscription = createSubscription({ filters: { assetCode: 'USDC' } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results).toHaveLength(1);
      expect(results[0].matched).toBe(true);
      expect(results[0].subscriptionId).toBe('sub_test123');
    });

    it('should not match event with different asset code', async () => {
      const event = createEvent({ assetCode: 'USDC' });
      const subscription = createSubscription({ filters: { assetCode: 'XLM' } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results).toHaveLength(1);
      expect(results[0].matched).toBe(false);
    });

    it('should match event with matching account filter', async () => {
      const event = createEvent({ sourceAccount: 'GSOURCE123' });
      const subscription = createSubscription({ filters: { account: 'GSOURCE123' } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(true);
    });

    it('should not match event with different account', async () => {
      const event = createEvent({ sourceAccount: 'GSOURCE123' });
      const subscription = createSubscription({ filters: { account: 'GOTHER123' } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(false);
    });

    it('should match event with matching contract ID filter', async () => {
      const event = createEvent({
        eventType: EventType.SOROBAN_CONTRACT_EVENT,
        contractId: 'CCONTRACT123',
      });
      const subscription = createSubscription({
        eventType: EventType.SOROBAN_CONTRACT_EVENT,
        filters: { contractId: 'CCONTRACT123' },
      });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(true);
    });

    it('should match event with matching event topic filter', async () => {
      const event = createEvent({
        eventType: EventType.SOROBAN_CONTRACT_EVENT,
        contractId: 'CCONTRACT123',
        eventTopic: 'transfer',
      });
      const subscription = createSubscription({
        eventType: EventType.SOROBAN_CONTRACT_EVENT,
        filters: { contractId: 'CCONTRACT123', eventTopic: 'transfer' },
      });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(true);
    });

    it('should not match event with different event topic', async () => {
      const event = createEvent({
        eventType: EventType.SOROBAN_CONTRACT_EVENT,
        contractId: 'CCONTRACT123',
        eventTopic: 'transfer',
      });
      const subscription = createSubscription({
        eventType: EventType.SOROBAN_CONTRACT_EVENT,
        filters: { contractId: 'CCONTRACT123', eventTopic: 'mint' },
      });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(false);
    });

    it('should match event with success status filter', async () => {
      const event = createEvent({ status: EventStatus.SUCCESS });
      const subscription = createSubscription({ filters: { successStatus: true } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(true);
    });

    it('should not match failed event when success filter is true', async () => {
      const event = createEvent({ status: EventStatus.FAILED });
      const subscription = createSubscription({ filters: { successStatus: true } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(false);
    });

    it('should match event with min/max amount filters', async () => {
      const event = createEvent({ eventData: { amount: '500.0000000' } });
      const subscription = createSubscription({ filters: { minAmount: '100', maxAmount: '1000' } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(true);
    });

    it('should not match event below min amount', async () => {
      const event = createEvent({ eventData: { amount: '50.0000000' } });
      const subscription = createSubscription({ filters: { minAmount: '100' } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(false);
    });

    it('should not match event above max amount', async () => {
      const event = createEvent({ eventData: { amount: '2000.0000000' } });
      const subscription = createSubscription({ filters: { maxAmount: '1000' } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(false);
    });

    it('should match event with matching asset issuer', async () => {
      const event = createEvent({ assetIssuer: 'GISSUER123' });
      const subscription = createSubscription({ filters: { assetIssuer: 'GISSUER123' } });

      mockPrisma.subscription.findMany.mockResolvedValue([subscription]);

      const results = await matcher.matchEvent(event);

      expect(results[0].matched).toBe(true);
    });

    it('should return empty results when no subscriptions match network/eventType', async () => {
      const event = createEvent({ network: Network.MAINNET });
      mockPrisma.subscription.findMany.mockResolvedValue([]);

      const results = await matcher.matchEvent(event);

      expect(results).toHaveLength(0);
    });

    it('should filter subscriptions by network and eventType', async () => {
      const event = createEvent({ network: Network.TESTNET, eventType: EventType.XLM_PAYMENT });
      mockPrisma.subscription.findMany.mockResolvedValue([]);

      await matcher.matchEvent(event);

      expect(mockPrisma.subscription.findMany).toHaveBeenCalledWith({
        where: {
          isActive: true,
          eventType: EventType.XLM_PAYMENT,
          network: Network.TESTNET,
        },
        select: expect.any(Object),
      });
    });
  });

  describe('invalidateCache', () => {
    it('should clear specific subscription cache', () => {
      matcher.invalidateCache('sub_test123');
    });

    it('should clear all cache when no subscription ID provided', () => {
      matcher.invalidateCache();
    });
  });
});