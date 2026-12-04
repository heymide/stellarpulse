import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { PrismaClient } from '@prisma/client';
import { Queue, Worker } from 'bullmq';
import apiRoutes from './routes';
import { setupSwagger } from './swagger';
import { errorHandler, notFoundHandler } from './middleware/validation';
import { IndexerManager } from '@stellarpulse/event-indexer';
import { EventMatcher } from '@stellarpulse/event-processor';
import { EventProcessor } from '@stellarpulse/event-processor';
import { WebhookDeliverer, RetryProcessor } from '@stellarpulse/webhook-engine';
import { Network } from '@stellarpulse/shared';

const app = express();
const prisma = new PrismaClient();

const PORT = process.env.PORT ?? 3001;
const REDIS_HOST = process.env.REDIS_HOST ?? 'localhost';
const REDIS_PORT = parseInt(process.env.REDIS_PORT ?? '6379');
const NETWORKS: Network[] = (process.env.NETWORKS?.split(',') as Network[]) ?? ['TESTNET'];

app.use(helmet({
  contentSecurityPolicy: false,
}));
app.use(cors({
  origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many requests' } },
});
app.use('/api/', limiter);

setupSwagger(app);

app.use('/api/v1', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

let indexerManager: IndexerManager;
let eventMatcher: EventMatcher;
let eventProcessor: EventProcessor;
let webhookDeliverer: WebhookDeliverer;
let retryProcessor: RetryProcessor;
let webhookQueue: Queue;

async function initializeServices(): Promise<void> {
  webhookQueue = new Queue('webhook-delivery', {
    connection: { host: REDIS_HOST, port: REDIS_PORT },
    defaultJobOptions: { removeOnComplete: 100, removeOnFail: 50 },
  });

  indexerManager = new IndexerManager(prisma);
  await indexerManager.initialize(NETWORKS, `redis://${REDIS_HOST}:${REDIS_PORT}`);

  eventMatcher = new EventMatcher({ prisma });

  eventProcessor = new EventProcessor({
    prisma,
    webhookQueue,
    matcher: eventMatcher,
  });

  indexerManager.setGlobalEventProcessor(async (event) => {
    await eventProcessor.processEvent(event);
  });

  webhookDeliverer = new WebhookDeliverer({
    prisma,
    defaultTimeoutMs: 10000,
    maxResponseSize: 1024 * 1024,
  });

  retryProcessor = new RetryProcessor({
    prisma,
    webhookQueue,
    deliverer: webhookDeliverer,
    concurrency: 10,
  });

  await indexerManager.loadSubscriptions();
  await indexerManager.startAll();
  await retryProcessor.start();

  console.log('All services initialized');
}

async function gracefulShutdown(): Promise<void> {
  console.log('Shutting down...');

  await indexerManager?.stopAll();
  await retryProcessor?.stop();
  await webhookQueue?.close();
  await prisma.$disconnect();

  process.exit(0);
}

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

async function start(): Promise<void> {
  try {
    await initializeServices();

    app.listen(PORT, () => {
      console.log(`StellarPulse API running on http://localhost:${PORT}`);
      console.log(`API Documentation: http://localhost:${PORT}/api/docs`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();

export { app, prisma };