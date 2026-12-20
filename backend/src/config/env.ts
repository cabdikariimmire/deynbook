import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

function requiredSecret(name: string, devFallback: string): string {
  const val = process.env[name]?.trim();
  if (val && val.length >= 16) return val;
  if (isProd) {
    throw new Error(`Environment variable ${name} must be set (min 16 characters) in production.`);
  }
  return devFallback;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  isProd,
  isTest,
  PORT: Number.parseInt(process.env.PORT ?? '5000', 10),
  MONGODB_URI:
    process.env.MONGODB_URI ??
    'mongodb://127.0.0.1:27018/deynbook?replicaSet=rs0&directConnection=true',
  REQUIRE_REPLICA_SET: process.env.REQUIRE_REPLICA_SET !== 'false',
  MONGOD_BIN: process.env.MONGOD_BIN ?? '',
  JWT_ACCESS_SECRET: requiredSecret(
    'JWT_ACCESS_SECRET',
    'deynbook-dev-access-secret-change-in-production-9f8e7d6c'
  ),
  JWT_REFRESH_SECRET: requiredSecret(
    'JWT_REFRESH_SECRET',
    'deynbook-dev-refresh-secret-change-in-production-1a2b3c4d'
  ),
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
  JWT_REFRESH_EXPIRES_DAYS: Number.parseInt(process.env.JWT_REFRESH_EXPIRES_DAYS ?? '7', 10),
  CLIENT_URLS: (process.env.CLIENT_URL ?? 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  COOKIE_SECURE: process.env.COOKIE_SECURE === 'true' || isProd,
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN?.trim() || undefined,
  RATE_LIMIT_WINDOW_MS: Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '900000', 10),
  RATE_LIMIT_MAX_REQUESTS: Number.parseInt(
    process.env.RATE_LIMIT_MAX_REQUESTS ?? (isTest ? '5000' : '600'),
    10
  ),
  AUTH_RATE_LIMIT_MAX: Number.parseInt(
    process.env.AUTH_RATE_LIMIT_MAX ?? (isTest ? '1000' : '40'),
    10
  ),
};
