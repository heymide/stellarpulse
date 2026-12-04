import { Request, Response, NextFunction } from 'express';
import {
  verifySignature,
  generateSignature,
} from '@stellarpulse/shared';

export interface WebhookVerificationConfig {
  toleranceMs: number;
}

export const DEFAULT_TOLERANCE_MS = 5 * 60 * 1000;

export function createWebhookVerificationMiddleware(config: WebhookVerificationConfig = { toleranceMs: DEFAULT_TOLERANCE_MS }) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const signature = req.headers['x-stellarpulse-signature'] as string;
    const timestamp = req.headers['x-stellarpulse-timestamp'] as string;
    const deliveryId = req.headers['x-stellarpulse-delivery'] as string;
    const eventId = req.headers['x-stellarpulse-event'] as string;

    if (!signature) {
      res.status(401).json({ error: 'Missing signature header' });
      return;
    }

    if (!timestamp) {
      res.status(401).json({ error: 'Missing timestamp header' });
      return;
    }

    const now = Date.now();
    const requestTime = new Date(timestamp).getTime();

    if (Math.abs(now - requestTime) > config.toleranceMs) {
      res.status(401).json({ error: 'Request timestamp outside tolerance' });
      return;
    }

    const payload = JSON.stringify(req.body);
    const secret = process.env.WEBHOOK_VERIFICATION_SECRET ?? '';

    if (!verifySignature(payload, secret, signature)) {
      res.status(401).json({ error: 'Invalid signature' });
      return;
    }

    (req as any).stellarpulse = {
      deliveryId,
      eventId,
      timestamp: requestTime,
    };

    next();
  };
}

export function generateWebhookHeaders(payload: object, secret: string): Record<string, string> {
  const payloadString = JSON.stringify(payload);
  const signature = generateSignature(payloadString, secret);
  const timestamp = new Date().toISOString();
  const deliveryId = `wh_${require('crypto').randomBytes(16).toString('hex')}`;
  const eventId = `evt_${require('crypto').randomBytes(16).toString('hex')}`;

  return {
    'Content-Type': 'application/json',
    'User-Agent': 'StellarPulse/1.0',
    'X-StellarPulse-Delivery': deliveryId,
    'X-StellarPulse-Event': eventId,
    'X-StellarPulse-Signature': signature,
    'X-StellarPulse-Timestamp': timestamp,
  };
}

export function verifyWebhookPayload(
  payload: object,
  secret: string,
  signature: string
): boolean {
  const payloadString = JSON.stringify(payload);
  return verifySignature(payloadString, secret, signature);
}

export interface VerifiedWebhookRequest extends Request {
  stellarpulse: {
    deliveryId: string | undefined;
    eventId: string | undefined;
    timestamp: number;
  };
}