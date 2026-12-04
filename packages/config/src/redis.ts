import { getEnv } from './env';

export interface RedisConnectionOptions {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db: number;
  tls?: Record<string, never>;
}

export function getRedisConnection(): RedisConnectionOptions {
  const env = getEnv();

  if (env.REDIS_URL) {
    const url = new URL(env.REDIS_URL);
    const db = url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0;
    const useTls = url.protocol === 'rediss:' || env.REDIS_TLS;

    return {
      host: url.hostname,
      port: url.port ? Number(url.port) : 6379,
      username: url.username ? decodeURIComponent(url.username) : env.REDIS_USERNAME,
      password: url.password ? decodeURIComponent(url.password) : env.REDIS_PASSWORD,
      db: Number.isInteger(db) ? db : env.REDIS_DB,
      ...(useTls ? { tls: {} } : {}),
    };
  }

  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    username: env.REDIS_USERNAME,
    password: env.REDIS_PASSWORD,
    db: env.REDIS_DB,
    ...(env.REDIS_TLS ? { tls: {} } : {}),
  };
}

export function getRedisUrl(): string {
  const env = getEnv();

  if (env.REDIS_URL) {
    return env.REDIS_URL;
  }

  const protocol = env.REDIS_TLS ? 'rediss' : 'redis';
  const username = env.REDIS_USERNAME ? encodeURIComponent(env.REDIS_USERNAME) : '';
  const password = env.REDIS_PASSWORD ? `:${encodeURIComponent(env.REDIS_PASSWORD)}` : '';
  const auth = username || password ? `${username}${password}@` : '';
  return `${protocol}://${auth}${env.REDIS_HOST}:${env.REDIS_PORT}/${env.REDIS_DB}`;
}
