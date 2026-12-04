import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WebhookDeliverer } from './webhook-deliverer';
import { DeliveryStatus, AttemptStatus } from '@stellarpulse/shared';

describe('WebhookDeliverer', () => {
  const mockPrisma = {
    webhookDelivery: {
      findUnique: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    },
    webhookAttempt: {
      create: vi.fn(),
    },
    subscription: {
      findUnique: vi.fn(),
    },
  };

  let deliverer: WebhookDeliverer;

  beforeEach(() => {
    vi.clearAllMocks();
    deliverer = new WebhookDeliverer({
      prisma: mockPrisma as any,
      defaultTimeoutMs: 10000,
      maxResponseSize: 1024 * 1024,
    });
  });

  const createDelivery = (overrides: any = {}) => ({
    id: 'del_123',
    deliveryId: 'wh_test123',
    subscriptionId: 'sub_test123',
    eventId: 'evt_test123',
    url: 'https://example.com/webhook',
    payload: { eventId: 'evt_test123', eventType: 'ASSET_TRANSFER' },
    signature: 'sig123',
    status: DeliveryStatus.PENDING,
    attempts: 0,
    maxAttempts: 5,
    nextRetryAt: new Date(),
    subscription: {
      id: 'sub_test123',
      webhookUrl: 'https://example.com/webhook',
      webhookSecret: 'secret123',
      retryPolicy: { maxAttempts: 5, baseDelayMs: 1000, maxDelayMs: 300000, backoffMultiplier: 2 },
    },
    ...overrides,
  });

  describe('deliver', () => {
    it('should return early if already delivered', async () => {
      const delivery = createDelivery({ status: DeliveryStatus.DELIVERED });

      mockPrisma.webhookDelivery.findUnique.mockResolvedValue(delivery);

      const result = await deliverer.deliver({ data: { deliveryId: 'wh_test123', subscriptionId: 'sub_test123', eventId: 'evt_test123' } } as any);

      expect(result.success).toBe(true);
      expect(result.attemptStatus).toBe(AttemptStatus.SUCCESS);
    });

    it('should throw if delivery not found', async () => {
      mockPrisma.webhookDelivery.findUnique.mockResolvedValue(null);

      await expect(deliverer.deliver({ data: { deliveryId: 'wh_notfound', subscriptionId: 'sub_test123', eventId: 'evt_test123' } } as any))
        .rejects.toThrow('Delivery wh_notfound not found');
    });

    it('should throw if delivery is in dead letter', async () => {
      const delivery = createDelivery({ status: DeliveryStatus.DEAD_LETTER });
      mockPrisma.webhookDelivery.findUnique.mockResolvedValue(delivery);

      await expect(deliverer.deliver({ data: { deliveryId: 'wh_test123', subscriptionId: 'sub_test123', eventId: 'evt_test123' } } as any))
        .rejects.toThrow('Delivery wh_test123 is in dead letter queue');
    });
  });

  describe('retryDelivery', () => {
    it('should throw if delivery not found', async () => {
      mockPrisma.webhookDelivery.findUnique.mockResolvedValue(null);

      await expect(deliverer.retryDelivery('wh_notfound'))
        .rejects.toThrow('Delivery wh_notfound not found');
    });

    it('should throw if already delivered', async () => {
      const delivery = createDelivery({ status: DeliveryStatus.DELIVERED });
      mockPrisma.webhookDelivery.findUnique.mockResolvedValue(delivery);

      await expect(deliverer.retryDelivery('wh_test123'))
        .rejects.toThrow('Delivery already successful');
    });

    it('should reset delivery and requeue', async () => {
      const delivery = createDelivery({ status: DeliveryStatus.FAILED, attempts: 3 });
      mockPrisma.webhookDelivery.findUnique.mockResolvedValue(delivery);
      mockPrisma.webhookDelivery.update.mockResolvedValue({ ...delivery, status: DeliveryStatus.PENDING, attempts: 0 });

      // Mock the deliver method to avoid actual HTTP call
      const deliverSpy = vi.spyOn(deliverer, 'deliver').mockResolvedValue({
        success: true,
        responseCode: 200,
        durationMs: 100,
        attemptStatus: AttemptStatus.SUCCESS,
      });

      const result = await deliverer.retryDelivery('wh_test123');

      expect(mockPrisma.webhookDelivery.update).toHaveBeenCalledWith({
        where: { deliveryId: 'wh_test123' },
        data: {
          status: DeliveryStatus.PENDING,
          nextRetryAt: expect.any(Date),
          attempts: 0,
          errorMessage: null,
        },
      });
      expect(result.success).toBe(true);
    });
  });
});