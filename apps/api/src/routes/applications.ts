import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { authenticateUser, requireOwnership, AuthenticatedRequest } from '../middleware/auth';
import { CreateApplicationSchema, PaginationSchema } from '@stellarpulse/shared';
import { AppError } from '@stellarpulse/shared';

const router = Router();
const prisma = new PrismaClient();

const updateApplicationSchema = CreateApplicationSchema.partial();

router.post('/', authenticateUser, validate(z.object({ body: CreateApplicationSchema })), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { name, description, environment } = req.body;

  const application = await prisma.application.create({
    data: {
      name,
      description,
      environment,
      userId: req.user!.id,
    },
  });

  res.status(201).json({ success: true, data: application });
});

router.get('/', authenticateUser, validate(z.object({ query: PaginationSchema })), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { page = 1, limit = 20 } = req.query as any;
  const skip = (page - 1) * limit;

  const [applications, total] = await Promise.all([
    prisma.application.findMany({
      where: { userId: req.user!.id },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { apiKeys: true, subscriptions: true } },
      },
    }),
    prisma.application.count({ where: { userId: req.user!.id } }),
  ]);

  res.json({
    success: true,
    data: applications,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

router.get('/:id', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const application = await prisma.application.findUnique({
    where: { id: req.params.id },
    include: {
      apiKeys: { where: { revokedAt: null }, select: { id: true, name: true, keyPrefix: true, lastUsedAt: true, expiresAt: true, createdAt: true } },
      subscriptions: { select: { id: true, name: true, eventType: true, network: true, isActive: true, createdAt: true } },
      _count: { select: { apiKeys: true, subscriptions: true } },
    },
  });

  if (!application) {
    throw new AppError('NOT_FOUND', 'Application not found', 404);
  }

  if (application.userId !== req.user!.id) {
    throw new AppError('FORBIDDEN', 'Insufficient permissions', 403);
  }

  res.json({ success: true, data: application });
});

router.patch('/:id', authenticateUser, requireOwnership, validate(z.object({ body: updateApplicationSchema, params: z.object({ id: z.string() }) })), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { name, description, environment } = req.body;

  const application = await prisma.application.update({
    where: { id: req.params.id },
    data: { name, description, environment },
  });

  res.json({ success: true, data: application });
});

router.delete('/:id', authenticateUser, requireOwnership, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  await prisma.application.delete({ where: { id: req.params.id } });
  res.status(204).send();
});

export default router;