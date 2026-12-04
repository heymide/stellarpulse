import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { AuthenticationError, AuthorizationError, AppError } from '@stellarpulse/shared';

const prisma = new PrismaClient();

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name?: string;
  };
  application?: {
    id: string;
    name: string;
    userId: string;
    environment: string;
  };
  apiKey?: {
    id: string;
    name: string;
    applicationId: string;
  };
}

const JWT_SECRET = process.env.JWT_SECRET ?? 'development-secret-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '7d';

export function generateToken(userId: string): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): { userId: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: string };
  } catch {
    return null;
  }
}

export async function authenticateUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new AuthenticationError('Missing or invalid authorization header');
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);

    if (!decoded) {
      throw new AuthenticationError('Invalid or expired token');
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      throw new AuthenticationError('User not found');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ success: false, error: { code: error.code, message: error.message } });
    } else {
      res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Authentication failed' } });
    }
  }
}

export async function authenticateApiKey(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const apiKey = req.headers['x-api-key'] as string;

    if (!apiKey) {
      throw new AuthenticationError('Missing API key');
    }

    const keyHash = require('crypto').createHash('sha256').update(apiKey).digest('hex');

    const keyRecord = await prisma.apiKey.findUnique({
      where: { keyHash },
      include: { application: true },
    });

    if (!keyRecord || keyRecord.revokedAt || (keyRecord.expiresAt && keyRecord.expiresAt < new Date())) {
      throw new AuthenticationError('Invalid or revoked API key');
    }

    await prisma.apiKey.update({
      where: { id: keyRecord.id },
      data: { lastUsedAt: new Date() },
    });

    req.application = {
      id: keyRecord.application.id,
      name: keyRecord.application.name,
      userId: keyRecord.application.userId,
      environment: keyRecord.application.environment,
    };
    req.apiKey = {
      id: keyRecord.id,
      name: keyRecord.name,
      applicationId: keyRecord.applicationId,
    };

    next();
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ success: false, error: { code: error.code, message: error.message } });
    } else {
      res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'API key authentication failed' } });
    }
  }
}

export function requireApplicationAccess(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.application) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Application context required' } });
    return;
  }
  next();
}

export function requireOwnership(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user || !req.application) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Authentication required' } });
    return;
  }

  if (req.application.userId !== req.user.id) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } });
    return;
  }

  next();
}

export function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const decoded = verifyToken(token);

    if (decoded) {
      prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, email: true, name: true },
      }).then(user => {
        if (user) req.user = user;
        next();
      }).catch(() => next());
      return;
    }
  }

  next();
}