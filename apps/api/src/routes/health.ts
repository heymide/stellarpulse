import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { createHorizonClient } from '@stellarpulse/stellar-client';
import { createSorobanClient } from '@stellarpulse/stellar-client';
import { Network } from '@stellarpulse/shared';

const router = Router();
const prisma = new PrismaClient();

router.get('/', async (req, res: Response): Promise<void> => {
  res.json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.npm_package_version ?? '0.1.0',
    },
  });
});

router.get('/stellar', async (req, res: Response): Promise<void> => {
  const networks: Network[] = ['TESTNET', 'MAINNET', 'FUTURENET'];
  const results: Record<string, any> = {};

  for (const network of networks) {
    try {
      const horizonClient = createHorizonClient(network);
      const sorobanClient = createSorobanClient(network);

      const [horizonLedger, sorobanLedger, sorobanHealth] = await Promise.allSettled([
        horizonClient.getLatestLedger(),
        sorobanClient.getLatestLedger(),
        sorobanClient.getHealthCheck(),
      ]);

      results[network] = {
        horizon: horizonLedger.status === 'fulfilled' ? {
          status: 'healthy',
          latestLedger: horizonLedger.value.sequence,
        } : {
          status: 'unhealthy',
          error: horizonLedger.reason?.message,
        },
        sorobanRpc: sorobanLedger.status === 'fulfilled' ? {
          status: 'healthy',
          latestLedger: sorobanLedger.value,
          health: sorobanHealth.status === 'fulfilled' ? sorobanHealth.value : 'unknown',
        } : {
          status: 'unhealthy',
          error: sorobanLedger.reason?.message,
        },
      };
    } catch (error) {
      results[network] = {
        horizon: { status: 'unhealthy', error: (error as Error).message },
        sorobanRpc: { status: 'unhealthy', error: (error as Error).message },
      };
    }
  }

  const allHealthy = Object.values(results).every(
    r => r.horizon.status === 'healthy' && r.sorobanRpc.status === 'healthy'
  );

  res.status(allHealthy ? 200 : 503).json({
    success: true,
    data: { networks: results },
  });
});

router.get('/workers', async (req, res: Response): Promise<void> => {
  const workers = await prisma.workerStatus.findMany({
    orderBy: { updatedAt: 'desc' },
  });

  res.json({
    success: true,
    data: { workers },
  });
});

router.get('/database', async (req, res: Response): Promise<void> => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      data: { status: 'healthy', latency: 'ok' },
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      data: { status: 'unhealthy', error: (error as Error).message },
    });
  }
});

router.get('/redis', async (req, res: Response): Promise<void> => {
  try {
    const { Queue } = await import('bullmq');
    const queue = new Queue('health-check', { connection: { host: process.env.REDIS_HOST ?? 'localhost', port: parseInt(process.env.REDIS_PORT ?? '6379') } });
    await queue.add('ping', {});
    await queue.close();
    res.json({ success: true, data: { status: 'healthy' } });
  } catch (error) {
    res.status(503).json({ success: false, data: { status: 'unhealthy', error: (error as Error).message } });
  }
});

export default router;