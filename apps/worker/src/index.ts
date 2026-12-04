import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { Queue, Worker } from 'bullmq';
import { IndexerManager } from '@stellarpulse/event-indexer';
import { EventMatcher } from '@stellarpulse/event-processor';
import { EventProcessor } from '@stellarpulse/event-processor';
import { WebhookDeliverer, RetryProcessor } from '@stellarpulse/webhook-engine';
import { Network } from '@stellarpulse/shared';

const prisma = new PrismaClient();

const REDIS_HOST = process.env.REDIS_HOST ?? 'localhost';
const REDIS_PORT = parseInt(process.env.REDIS_PORT ?? '6379');
const NETWORKS: Network[] = (process.env.NETWORKS?.split(',') as Network[]) ?? ['TESTNET'];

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

  console.log('Worker services initialized');
}

async function gracefulShutdown(): Promise<void> {
  console.log('Shutting down worker...');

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
    console.log('StellarPulse worker running');
  } catch (error) {
    console.error('Failed to start worker:', error);
    process.exit(1);
  }
}

start();