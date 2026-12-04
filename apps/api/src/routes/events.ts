import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { authenticateUser, AuthenticatedRequest } from '../middleware/auth';
import { EventQuerySchema, PaginationSchema, Network, EventType, EventStatus } from '@stellarpulse/shared';

const router = Router();
const prisma = new PrismaClient();

const eventParamsSchema = z.object({ id: z.string() });

router.get('/', authenticateUser, validate(z.object({ query: EventQuerySchema })), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { page = 1, limit = 20, network, eventType, account, assetCode, contractId, status, fromLedger, toLedger, fromDate, toDate } = req.query as any;
  const skip = (page - 1) * limit;

  const where: any = {};

  if (network) where.network = network;
  if (eventType) where.eventType = eventType;
  if (account) where.sourceAccount = account;
  if (assetCode) where.assetCode = assetCode;
  if (contractId) where.contractId = contractId;
  if (status) where.status = status;

  if (fromLedger || toLedger) {
    where.ledgerSequence = {};
    if (fromLedger) where.ledgerSequence.gte = BigInt(fromLedger);
    if (toLedger) where.ledgerSequence.lte = BigInt(toLedger);
  }

  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt.gte = new Date(fromDate);
    if (toDate) where.createdAt.lte = new Date(toDate);
  }

  const [events, total] = await Promise.all([
    prisma.indexedEvent.findMany({
      where,
      skip,
      take: limit,
      orderBy: { ledgerSequence: 'desc' },
    }),
    prisma.indexedEvent.count({ where }),
  ]);

  res.json({
    success: true,
    data: events,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

router.get('/:id', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const event = await prisma.indexedEvent.findUnique({
    where: { eventId: req.params.id },
    include: {
      subscriptions: { include: { subscription: { select: { id: true, name: true } } } },
    },
  });

  if (!event) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found' } });
    return;
  }

  res.json({ success: true, data: event });
});

router.get('/stats/summary', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { network, fromDate, toDate } = req.query as any;

  const where: any = {};
  if (network) where.network = network;
  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt.gte = new Date(fromDate);
    if (toDate) where.createdAt.lte = new Date(toDate);
  }

  const [byType, byNetwork, byStatus, total] = await Promise.all([
    prisma.indexedEvent.groupBy({ by: ['eventType'], where, _count: { eventType: true } }),
    prisma.indexedEvent.groupBy({ by: ['network'], where, _count: { network: true } }),
    prisma.indexedEvent.groupBy({ by: ['status'], where, _count: { status: true } }),
    prisma.indexedEvent.count({ where }),
  ]);

  res.json({
    success: true,
    data: { total, byType, byNetwork, byStatus },
  });
});

export default router;