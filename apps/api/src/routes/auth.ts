import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { authenticateUser, generateToken, AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '@stellarpulse/shared';

const router = Router();
const prisma = new PrismaClient();

const registerSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8).max(128),
    name: z.string().min(1).max(255).optional(),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string(),
  }),
});

router.post('/register', validate(registerSchema), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { email, password, name } = req.body;

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new AppError('CONFLICT', 'Email already registered', 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: { email, passwordHash, name },
    select: { id: true, email: true, name: true, createdAt: true },
  });

  const token = generateToken(user.id);

  res.status(201).json({
    success: true,
    data: { user, token },
  });
});

router.post('/login', validate(loginSchema), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError('AUTHENTICATION_ERROR', 'Invalid credentials', 401);
  }

  const validPassword = await bcrypt.compare(password, user.passwordHash);
  if (!validPassword) {
    throw new AppError('AUTHENTICATION_ERROR', 'Invalid credentials', 401);
  }

  const token = generateToken(user.id);

  res.json({
    success: true,
    data: {
      user: { id: user.id, email: user.email, name: user.name },
      token,
    },
  });
});

router.get('/me', authenticateUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  res.json({
    success: true,
    data: { user: req.user },
  });
});

export default router;