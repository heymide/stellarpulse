import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { authenticateUser, requireOwnership, AuthenticatedRequest } from '../middleware/auth';
import { CreateApiKeySchema, generateApiKey, generateTestApiKey, hashApiKey } from '@stellarpulse/shared';
import { AppError } from '@stellarpulse/shared';

const router = Router();
const prisma = new PrismaClient();

router.post('/:appId/keys', authenticateUser, requireOwnership, validate(z.object({ body: CreateApiKeySchema, params: z.object({ appId: z.string() }) })), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { name, expiresAt } = req.body;
  const { appId } = req.params;

  const application = await prisma.application.findUnique({ where: { id: appId } });
  if (!application || application.userId !== req.user!.id) {
    throw new AppError('NOT_FOUND', 'Application not found', 404);
  }

  const { key, prefix, hash } = application.environment === 'PRODUCTION' ? generateApiKey() : generateTestApiKey();

  const apiKey = await prisma.apiKey.create({
    data: {
      name,
      keyHash: hash,
      keyPrefix: prefix,
      applicationId: appId,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    },
    select: { id: true, name: true, keyPrefix: true, expiresAt: true, createdAt: true },
  });

  res.status(201).json({
    success: true,
    data: { ...apiKey, key },
  });
});

router.get('/:appId/keys', authenticateUser, requireOwnership, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { appId } = req.params;

  const application = await prisma.application.findUnique({ where: { id: appId } });
  if (!application || application.userId !== req.user!.id) {
    throw new AppError('NOT_FOUND', 'Application not found', 404);
  }

  const keys = await prisma.apiKey.findMany({
    where: { applicationId: appId },
    select: { id: true, name: true, keyPrefix: true, lastUsedAt: true, revokedAt: true, expiresAt: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, data: keys });
});

router.delete('/:appId/keys/:keyId', authenticateUser, requireOwnership, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { appId, keyId } = req.params;

  const apiKey = await prisma.apiKey.findUnique({
    where: { id: keyId },
    include: { application: true },
  });

  if (!apiKey || apiKey.applicationId !== appId || apiKey.application.userId !== req.user!.id) {
    throw new AppError('NOT_FOUND', 'API key not found', 404);
  }

  await prisma.apiKey.update({
    where: { id: keyId },
    data: { revokedAt: new Date() },
  });

  res.status(204).send();
});

router.post('/:appId/keys/:keyId/rotate', authenticateUser, requireOwnership, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { appId, keyId } = req.params;

  const oldKey = await prisma.apiKey.findUnique({
    where: { id: keyId },
    include: { application: true },
  });

  if (!oldKey || oldKey.applicationId !== appId || oldKey.application.userId !== req.user!.id) {
    throw new AppError('NOT_FOUND', 'API key not found', 404);
  }

  await prisma.apiKey.update({
    where: { id: keyId },
    data: { revokedAt: new Date() },
  });

  const { key, prefix, hash } = oldKey.application.environment === 'PRODUCTION' ? generateApiKey() : generateTestApiKey();

  const newKey = await prisma.apiKey.create({
    data: {
      name: oldKey.name,
      keyHash: hash,
      keyPrefix: prefix,
      applicationId: appId,
      expiresAt: oldKey.expiresAt,
    },
    select: { id: true, name: true, keyPrefix: true, expiresAt: true, createdAt: true },
  });

  res.json({ success: true, data: { ...newKey, key } });
});

export default router;