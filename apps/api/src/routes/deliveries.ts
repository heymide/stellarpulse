import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { authenticateUser, AuthenticatedRequest } from '../middleware/auth';
import { DeliveryQuerySchema, PaginationSchema, DeliveryStatus } from '@stellarpulse/shared';

const router = Router();
const prisma = new PrismaClient();

const deliveryParamsSchema = z.object({ id: z.string() });

router.get('/', authenticateUser, validate(z.object({ query: DeliveryQuerySchema })), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { page = 1, limit = 20, subscriptionId, status, fromDate, toDate } = req.query as any;
  const skip = (page - 1) * limit;

  const where: any = { subscription: { userId: req.user!.id } };

  if (subscriptionId) where.subscriptionId = subscriptionId;
  if (status) where.status = status;
  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt.gte = new Date(fromDate);
    if (toDate) where.createdAt.lte = new Date(toDate);
  }

  const [deliveries, total] = await Promise.all([
    prisma.webhookDelivery.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        subscription: { select: { id: true, name: true } },
        event: { select: { eventId: true, eventType: true, network: true, transactionHash: true } },
        attempts: { orderBy: { attemptNumber: 'asc' } },
      },
    }),
    prisma.webhookDelivery.count({ where }),
  ]);

  res.json({
    success: true,
    data: deliveries,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

router.get('/:id', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const delivery = await prisma.webhookDelivery.findUnique({
    where: { id: req.params.id },
    include: {
      subscription: { select: { id: true, name: true, userId: true } },
      event: true,
      attempts: { orderBy: { attemptNumber: 'asc' } },
    },
  });

  if (!delivery || delivery.subscription.userId !== req.user!.id) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Delivery not found' } });
    return;
  }

  res.json({ success: true, data: delivery });
});

router.post('/:id/retry', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const delivery = await prisma.webhookDelivery.findUnique({
    where: { id: req.params.id },
    include: { subscription: true },
  });

  if (!delivery || delivery.subscription.userId !== req.user!.id) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Delivery not found' } });
    return;
  }

  if (delivery.status === 'DELIVERED') {
    res.status(400).json({ success: false, error: { code: 'CONFLICT', message: 'Delivery already successful' } });
    return;
  }

  await prisma.webhookDelivery.update({
    where: { id: req.params.id },
    data: {
      status: 'PENDING',
      nextRetryAt: new Date(),
      attempts: 0,
      errorMessage: null,
    },
  });

  const { Queue } = await import('bullmq');
  const webhookQueue = new Queue('webhook-delivery', { connection: { host: process.env.REDIS_HOST ?? 'localhost', port: parseInt(process.env.REDIS_PORT ?? '6379') } });

  await webhookQueue.add('deliver-webhook', {
    deliveryId: delivery.deliveryId,
    subscriptionId: delivery.subscriptionId,
    eventId: delivery.eventId,
  }, {
    attempts: delivery.maxAttempts,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: 100,
    removeOnFail: 50,
  });

  await webhookQueue.close();

  res.json({ success: true, message: 'Delivery retry queued' });
});

router.get('/stats/summary', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { fromDate, toDate } = req.query as any;

  const where: any = { subscription: { userId: req.user!.id } };
  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt.gte = new Date(fromDate);
    if (toDate) where.createdAt.lte = new Date(toDate);
  }

  const [byStatus, total] = await Promise.all([
    prisma.webhookDelivery.groupBy({ by: ['status'], where, _count: { status: true } }),
    prisma.webhookDelivery.count({ where }),
  ]);

  res.json({ success: true, data: { total, byStatus } });
});

export default router;