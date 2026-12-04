import { z } from 'zod';

const DEFAULT_JWT_SECRET = 'development-secret-change-in-production';

const booleanFromEnv = z.preprocess((value) => {
  if (typeof value === 'string') {
    return value.toLowerCase() === 'true';
  }
  return value;
}, z.boolean());

const networkSchema = z.enum(['TESTNET', 'MAINNET', 'FUTURENET']);

const networksFromEnv = z
  .string()
  .default('TESTNET')
  .transform((value) => value.split(',').map((item) => item.trim()).filter(Boolean))
  .pipe(z.array(networkSchema).min(1));

const originsFromEnv = z
  .string()
  .default('http://localhost:3000')
  .transform((value) => value.split(',').map((item) => item.trim()).filter(Boolean))
  .pipe(z.array(z.string().url()).min(1));

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    DATABASE_URL: z
      .string()
      .min(1)
      .default('postgresql://stellarpulse:stellarpulse@localhost:5432/stellarpulse?schema=public'),
    REDIS_URL: z.string().url().optional(),
    REDIS_HOST: z.string().min(1).default('localhost'),
    REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(6379),
    REDIS_USERNAME: z.string().optional(),
    REDIS_PASSWORD: z.string().optional(),
    REDIS_TLS: booleanFromEnv.default(false),
    REDIS_DB: z.coerce.number().int().min(0).default(0),
    JWT_SECRET: z.string().default(DEFAULT_JWT_SECRET),
    JWT_EXPIRES_IN: z.string().min(1).default('7d'),
    NETWORKS: networksFromEnv,
    CORS_ORIGIN: originsFromEnv,
    NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:3001/api/v1'),
    WEBHOOK_VERIFICATION_SECRET: z.string().optional(),
    ENABLE_SWAGGER: booleanFromEnv.default(false),
    TRUST_PROXY: booleanFromEnv.default(false),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') {
      return;
    }

    if (env.JWT_SECRET === DEFAULT_JWT_SECRET || env.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be set to a random value of at least 32 characters in production',
      });
    }

    if (env.DATABASE_URL.includes('stellarpulse:stellarpulse@localhost')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL must point to a production database in production',
      });
    }

    if (env.CORS_ORIGIN.some((origin) => origin === '*')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: 'Wildcard CORS origins are not allowed in production',
      });
    }
  });

export type Env = z.infer<typeof EnvSchema>;

let cachedEnv: Env | undefined;

export function getEnv(): Env {
  if (!cachedEnv) {
    const result = EnvSchema.safeParse(process.env);

    if (!result.success) {
      const details = result.error.issues
        .map((issue) => `${issue.path.join('.') || 'environment'}: ${issue.message}`)
        .join('; ');
      throw new Error(`Invalid environment configuration: ${details}`);
    }

    cachedEnv = result.data;
  }

  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = undefined;
}
