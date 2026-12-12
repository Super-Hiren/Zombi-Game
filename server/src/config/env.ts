import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ServerEnvConfig {
  nodeEnv: string;
  host: string;
  port: number;
  corsOrigins: string[];
  pingIntervalMs: number;
  pingMaxRetries: number;
}

/**
 * Loads server/.env in local development if present, without overriding
 * already-set process environment variables.
 */
function loadDotEnvIfPresent(): void {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const envPath = path.resolve(currentDir, '../../.env');
  if (!fs.existsSync(envPath)) {
    return;
  }

  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const sepIndex = trimmed.indexOf('=');
    if (sepIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, sepIndex).trim();
    const value = trimmed.slice(sepIndex + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function parseInteger(raw: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.floor(parsed)));
}

export function loadServerEnv(): ServerEnvConfig {
  loadDotEnvIfPresent();

  const corsRaw = process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173';
  const corsOrigins = corsRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    host: process.env.HOST ?? '0.0.0.0',
    port: parseInteger(process.env.PORT, 2567, 1, 65535),
    corsOrigins,
    pingIntervalMs: parseInteger(process.env.PING_INTERVAL_MS, 5000, 0, 60000),
    pingMaxRetries: parseInteger(process.env.PING_MAX_RETRIES, 3, 1, 10),
  };
}
