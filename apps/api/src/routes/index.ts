import { Router } from 'express';
import authRouter from './auth';
import applicationsRouter from './applications';
import apiKeysRouter from './api-keys';
import subscriptionsRouter from './subscriptions';
import eventsRouter from './events';
import deliveriesRouter from './deliveries';
import healthRouter from './health';

const router = Router();

router.use('/auth', authRouter);
router.use('/apps', applicationsRouter);
router.use('/apps', apiKeysRouter);
router.use('/subscriptions', subscriptionsRouter);
router.use('/events', eventsRouter);
router.use('/deliveries', deliveriesRouter);
router.use('/health', healthRouter);

export default router;