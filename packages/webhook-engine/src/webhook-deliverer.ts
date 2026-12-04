import { PrismaClient } from '@prisma/client';
import { Job } from 'bullmq';
import axios, { AxiosError } from 'axios';
import {
  DeliveryStatus,
  AttemptStatus,
  WebhookPayload,
  isPrivateIp,
  resolveAndValidateUrl,
  sanitizeError,
} from '@stellarpulse/shared';

export interface WebhookDelivererConfig {
  prisma: PrismaClient;
  defaultTimeoutMs: number;
  maxResponseSize: number;
}

export interface DeliveryJobData {
  deliveryId: string;
  subscriptionId: string;
  eventId: string;
}

export interface DeliveryResult {
  success: boolean;
  responseCode?: number;
  responseBody?: string;
  errorMessage?: string;
  durationMs: number;
  attemptStatus: AttemptStatus;
}

export class WebhookDeliverer {
  private prisma: PrismaClient;
  private defaultTimeoutMs: number;
  private maxResponseSize: number;

  constructor(config: WebhookDelivererConfig) {
    this.prisma = config.prisma;
    this.defaultTimeoutMs = config.defaultTimeoutMs;
    this.maxResponseSize = config.maxResponseSize;
  }

  async deliver(job: Job<DeliveryJobData>): Promise<DeliveryResult> {
    const { deliveryId } = job.data;
    const startTime = Date.now();

    const delivery = await this.prisma.webhookDelivery.findUnique({
      where: { deliveryId },
      include: { subscription: true },
    });

    if (!delivery) {
      throw new Error(`Delivery ${deliveryId} not found`);
    }

    if (delivery.status === 'DELIVERED') {
      return {
        success: true,
        responseCode: delivery.responseCode ?? 200,
        responseBody: delivery.responseBody,
        durationMs: Date.now() - startTime,
        attemptStatus: 'SUCCESS',
      };
    }

    if (delivery.status === 'DEAD_LETTER') {
      throw new Error(`Delivery ${deliveryId} is in dead letter queue`);
    }

    const attemptNumber = delivery.attempts + 1;

    const urlValidation = await resolveAndValidateUrl(delivery.url);
    if (!urlValidation.isAllowed) {
      await this.recordAttempt(deliveryId, attemptNumber, {
        success: false,
        responseCode: 0,
        errorMessage: 'URL validation failed: private or disallowed IP',
        durationMs: Date.now() - startTime,
        attemptStatus: 'ERROR',
      });

      await this.markDeadLetter(deliveryId, 'URL validation failed: private or disallowed IP');
      throw new Error('URL validation failed');
    }

    try {
      const response = await axios.post(delivery.url, delivery.payload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'StellarPulse/1.0',
          'X-StellarPulse-Delivery': deliveryId,
          'X-StellarPulse-Event': delivery.eventId,
          'X-StellarPulse-Signature': delivery.signature ?? '',
          'X-StellarPulse-Timestamp': new Date().toISOString(),
        },
        timeout: this.defaultTimeoutMs,
        maxContentLength: this.maxResponseSize,
        maxBodyLength: this.maxResponseSize,
        validateStatus: () => true,
      });

      const durationMs = Date.now() - startTime;
      const isSuccess = response.status >= 200 && response.status < 300;

      await this.recordAttempt(deliveryId, attemptNumber, {
        success: isSuccess,
        responseCode: response.status,
        responseBody: this.truncateResponse(response.data),
        durationMs,
        attemptStatus: isSuccess ? 'SUCCESS' : 'FAILED',
      });

      if (isSuccess) {
        await this.markDelivered(deliveryId, response.status, this.truncateResponse(response.data));
        return {
          success: true,
          responseCode: response.status,
          responseBody: this.truncateResponse(response.data),
          durationMs,
          attemptStatus: 'SUCCESS',
        };
      } else {
        await this.scheduleRetry(deliveryId, response.status, this.truncateResponse(response.data));
        return {
          success: false,
          responseCode: response.status,
          responseBody: this.truncateResponse(response.data),
          durationMs,
          attemptStatus: 'FAILED',
        };
      }
    } catch (error) {
      const durationMs = Date.now() - startTime;

      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError;

        let attemptStatus: AttemptStatus = 'ERROR';
        let errorMessage = axiosError.message;

        if (axiosError.code === 'ECONNABORTED' || axiosError.message.includes('timeout')) {
          attemptStatus = 'TIMEOUT';
          errorMessage = 'Request timeout';
        } else if (axiosError.response) {
          attemptStatus = 'FAILED';
          errorMessage = `HTTP ${axiosError.response.status}: ${axiosError.response.statusText}`;
        } else if (axiosError.code === 'ENOTFOUND' || axiosError.code === 'ECONNREFUSED') {
          attemptStatus = 'ERROR';
          errorMessage = `Connection error: ${axiosError.message}`;
        }

        await this.recordAttempt(deliveryId, attemptNumber, {
          success: false,
          responseCode: axiosError.response?.status,
          responseBody: this.truncateResponse(axiosError.response?.data),
          errorMessage,
          durationMs,
          attemptStatus,
        });

        if (attemptNumber >= delivery.maxAttempts) {
          await this.markDeadLetter(deliveryId, errorMessage);
        } else {
          await this.scheduleRetry(deliveryId, axiosError.response?.status, errorMessage);
        }

        return {
          success: false,
          responseCode: axiosError.response?.status,
          responseBody: this.truncateResponse(axiosError.response?.data),
          errorMessage,
          durationMs,
          attemptStatus,
        };
      }

      await this.recordAttempt(deliveryId, attemptNumber, {
        success: false,
        errorMessage: (error as Error).message,
        durationMs,
        attemptStatus: 'ERROR',
      });

      if (attemptNumber >= delivery.maxAttempts) {
        await this.markDeadLetter(deliveryId, (error as Error).message);
      } else {
        await this.scheduleRetry(deliveryId, 0, (error as Error).message);
      }

      throw error;
    }
  }

  private async recordAttempt(
    deliveryId: string,
    attemptNumber: number,
    result: DeliveryResult
  ): Promise<void> {
    await this.prisma.webhookAttempt.create({
      data: {
        deliveryId,
        attemptNumber,
        status: result.attemptStatus,
        responseCode: result.responseCode,
        responseBody: result.responseBody,
        errorMessage: result.errorMessage,
        durationMs: result.durationMs,
      },
    });

    await this.prisma.webhookDelivery.update({
      where: { deliveryId },
      data: {
        attempts: attemptNumber,
        lastAttemptAt: new Date(),
        status: result.success ? 'DELIVERED' : (attemptNumber >= (await this.getMaxAttempts(deliveryId)) ? 'DEAD_LETTER' : 'PENDING'),
      },
    });
  }

  private async getMaxAttempts(deliveryId: string): Promise<number> {
    const delivery = await this.prisma.webhookDelivery.findUnique({
      where: { deliveryId },
      select: { maxAttempts: true },
    });
    return delivery?.maxAttempts ?? 5;
  }

  private async markDelivered(deliveryId: string, responseCode: number, responseBody?: string): Promise<void> {
    await this.prisma.webhookDelivery.update({
      where: { deliveryId },
      data: {
        status: 'DELIVERED',
        responseCode,
        responseBody,
        completedAt: new Date(),
      },
    });
  }

  private async scheduleRetry(deliveryId: string, responseCode?: number, errorMessage?: string): Promise<void> {
    const delivery = await this.prisma.webhookDelivery.findUnique({
      where: { deliveryId },
      include: { subscription: true },
    });

    if (!delivery) return;

    const retryPolicy = delivery.subscription.retryPolicy as any ?? {};
    const baseDelay = retryPolicy.baseDelayMs ?? 1000;
    const maxDelay = retryPolicy.maxDelayMs ?? 300000;
    const multiplier = retryPolicy.backoffMultiplier ?? 2;
    const attempt = delivery.attempts;

    const delay = Math.min(baseDelay * Math.pow(multiplier, attempt), maxDelay);
    const jitter = delay * 0.1 * Math.random();
    const nextRetryAt = new Date(Date.now() + delay + jitter);

    await this.prisma.webhookDelivery.update({
      where: { deliveryId },
      data: {
        nextRetryAt,
        errorMessage,
        responseCode,
        status: 'PENDING',
      },
    });
  }

  private async markDeadLetter(deliveryId: string, errorMessage: string): Promise<void> {
    await this.prisma.webhookDelivery.update({
      where: { deliveryId },
      data: {
        status: 'DEAD_LETTER',
        errorMessage,
        completedAt: new Date(),
      },
    });
  }

  private truncateResponse(data: any): string | undefined {
    if (data === undefined || data === null) return undefined;
    const str = typeof data === 'string' ? data : JSON.stringify(data);
    return str.length > this.maxResponseSize ? str.substring(0, this.maxResponseSize) + '...' : str;
  }

  async retryDelivery(deliveryId: string): Promise<DeliveryResult> {
    const delivery = await this.prisma.webhookDelivery.findUnique({
      where: { deliveryId },
    });

    if (!delivery) {
      throw new Error(`Delivery ${deliveryId} not found`);
    }

    if (delivery.status === 'DELIVERED') {
      throw new Error('Delivery already successful');
    }

    await this.prisma.webhookDelivery.update({
      where: { deliveryId },
      data: {
        status: 'PENDING',
        nextRetryAt: new Date(),
        attempts: 0,
      },
    });

    return this.deliver({ data: { deliveryId, subscriptionId: delivery.subscriptionId, eventId: delivery.eventId } } as Job<DeliveryJobData>);
  }
}

export function createWebhookDeliverer(config: WebhookDelivererConfig): WebhookDeliverer {
  return new WebhookDeliverer(config);
}