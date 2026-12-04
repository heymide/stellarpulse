import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { authenticateUser, requireOwnership, authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { CreateSubscriptionSchema, UpdateSubscriptionSchema, EventQuerySchema, PaginationSchema, Network, EventType, SubscriptionFilters } from '@stellarpulse/shared';
import { AppError } from '@stellarpulse/shared';
import { resolveAndValidateUrl } from '@stellarpulse/shared';

const router = Router();
const prisma = new PrismaClient();

const subscriptionParamsSchema = z.object({ id: z.string() });
const appParamsSchema = z.object({ appId: z.string() });

router.post('/', authenticateApiKey, validate(z.object({ body: CreateSubscriptionSchema })), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { name, description, network, eventType, filters, webhookUrl, webhookSecret, retryPolicy } = req.body;

  if (!req.application) {
    throw new AppError('FORBIDDEN', 'Application context required', 403);
  }

  const urlValidation = await resolveAndValidateUrl(webhookUrl);
  if (!urlValidation.isAllowed) {
    throw new AppError('VALIDATION_ERROR', 'Webhook URL not allowed: private or disallowed IP', 400);
  }

  const secret = webhookSecret ?? require('crypto').randomBytes(32).toString('hex');

  const subscription = await prisma.subscription.create({
    data: {
      name,
      description,
      network,
      eventType,
      filters: filters as any,
      webhookUrl,
      webhookSecret: secret,
      retryPolicy: retryPolicy as any ?? {},
      applicationId: req.application.id,
      userId: req.application.userId,
    },
  });

  res.status(201).json({ success: true, data: subscription });
});

router.get('/', authenticateUser, validate(z.object({ query: PaginationSchema })), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { page = 1, limit = 20 } = req.query as any;
  const skip = (page - 1) * limit;

  const [subscriptions, total] = await Promise.all([
    prisma.subscription.findMany({
      where: { userId: req.user!.id },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        application: { select: { id: true, name: true } },
        _count: { select: { deliveries: true } },
      },
    }),
    prisma.subscription.count({ where: { userId: req.user!.id } }),
  ]);

  res.json({
    success: true,
    data: subscriptions,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

router.get('/:id', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const subscription = await prisma.subscription.findUnique({
    where: { id: req.params.id },
    include: {
      application: { select: { id: true, name: true } },
      deliveries: { take: 10, orderBy: { createdAt: 'desc' } },
    },
  });

  if (!subscription) {
    throw new AppError('NOT_FOUND', 'Subscription not found', 404);
  }

  if (subscription.userId !== req.user!.id) {
    throw new AppError('FORBIDDEN', 'Insufficient permissions', 403);
  }

  res.json({ success: true, data: subscription });
});

router.patch('/:id', authenticateUser, validate(z.object({ body: UpdateSubscriptionSchema, params: subscriptionParamsSchema })), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { name, description, filters, webhookUrl, webhookSecret, retryPolicy, isActive } = req.body;

  const subscription = await prisma.subscription.findUnique({
    where: { id: req.params.id },
  });

  if (!subscription || subscription.userId !== req.user!.id) {
    throw new AppError('NOT_FOUND', 'Subscription not found', 404);
  }

  if (webhookUrl) {
    const urlValidation = await resolveAndValidateUrl(webhookUrl);
    if (!urlValidation.isAllowed) {
      throw new AppError('VALIDATION_ERROR', 'Webhook URL not allowed: private or disallowed IP', 400);
    }
  }

  const updated = await prisma.subscription.update({
    where: { id: req.params.id },
    data: {
      name,
      description,
      filters: filters as any,
      webhookUrl,
      webhookSecret: webhookSecret ?? subscription.webhookSecret,
      retryPolicy: retryPolicy as any,
      isActive,
    },
  });

  res.json({ success: true, data: updated });
});

router.delete('/:id', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const subscription = await prisma.subscription.findUnique({
    where: { id: req.params.id },
  });

  if (!subscription || subscription.userId !== req.user!.id) {
    throw new AppError('NOT_FOUND', 'Subscription not found', 404);
  }

  await prisma.subscription.delete({ where: { id: req.params.id } });
  res.status(204).send();
});

router.post('/:id/activate', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const subscription = await prisma.subscription.findUnique({ where: { id: req.params.id } });
  if (!subscription || subscription.userId !== req.user!.id) {
    throw new AppError('NOT_FOUND', 'Subscription not found', 404);
  }

  await prisma.subscription.update({
    where: { id: req.params.id },
    data: { isActive: true },
  });

  res.json({ success: true, message: 'Subscription activated' });
});

router.post('/:id/deactivate', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const subscription = await prisma.subscription.findUnique({ where: { id: req.params.id } });
  if (!subscription || subscription.userId !== req.user!.id) {
    throw new AppError('NOT_FOUND', 'Subscription not found', 404);
  }

  await prisma.subscription.update({
    where: { id: req.params.id },
    data: { isActive: false },
  });

  res.json({ success: true, message: 'Subscription deactivated' });
});

export default router;