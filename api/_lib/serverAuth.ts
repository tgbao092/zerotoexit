import { createHmac, timingSafeEqual } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface ApiReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ApiRes {
  status: (code: number) => { json: (body: unknown) => void };
  setHeader: (name: string, value: string) => void;
}

export const SEED_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MP_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

let cachedAdminClient: { key: string; client: SupabaseClient } | null = null;
const memoryRateBuckets = new Map<string, { count: number; resetAt: number }>();

export function resetServerAuthCaches(): void {
  cachedAdminClient = null;
  memoryRateBuckets.clear();
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceRoleKey) return null;

  const cacheKey = `${supabaseUrl}::${serviceRoleKey}`;
  const bypassCache = Boolean(process.env.VITEST);
  if (!bypassCache && cachedAdminClient?.key === cacheKey) {
    return cachedAdminClient.client;
  }

  try {
    const client = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    if (!bypassCache) {
      cachedAdminClient = { key: cacheKey, client };
    }
    return client;
  } catch {
    return null;
  }
}

export function getSigningSecret(): string | null {
  const secret = process.env.RUN_SEED_SECRET?.trim();
  return secret || null;
}

export function getMissingServerEnvVars(requireSigningSecret: boolean): string[] {
  const missing: string[] = [];
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl) missing.push('SUPABASE_URL');
  if (!serviceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (requireSigningSecret && !getSigningSecret()) {
    missing.push('RUN_SEED_SECRET');
  }
  return missing;
}

export function parseJsonBody<T>(req: ApiReq): T | null {
  try {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body) as T;
    }
    return (req.body ?? {}) as T;
  } catch {
    return null;
  }
}

export function isPayloadTooLarge(req: ApiReq, maxBytes: number): boolean {
  const rawLength = getHeaderValue(req, 'content-length');
  if (rawLength) {
    const parsed = Number(rawLength);
    if (Number.isFinite(parsed) && parsed > maxBytes) {
      return true;
    }
  }
  if (typeof req.body === 'string') {
    return Buffer.byteLength(req.body, 'utf8') > maxBytes;
  }
  if (req.body && typeof req.body === 'object') {
    try {
      return Buffer.byteLength(JSON.stringify(req.body), 'utf8') > maxBytes;
    } catch {
      return true;
    }
  }
  return false;
}

export function checkMemoryRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number,
  nowMs = Date.now(),
): boolean {
  if (memoryRateBuckets.size > 1000) {
    for (const [key, entry] of memoryRateBuckets) {
      if (entry.resetAt <= nowMs) {
        memoryRateBuckets.delete(key);
      }
    }
  }

  const existing = memoryRateBuckets.get(bucketKey);
  if (!existing || existing.resetAt <= nowMs) {
    memoryRateBuckets.set(bucketKey, { count: 1, resetAt: nowMs + windowMs });
    return false;
  }

  existing.count += 1;
  return existing.count > limit;
}

export function getHeaderValue(
  req: ApiReq,
  name: string,
): string | undefined {
  const headers = req.headers;
  if (!headers) return undefined;
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return direct[0];
  return direct;
}

export function extractClientIp(req: ApiReq): string {
  const forwarded = getHeaderValue(req, 'x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = getHeaderValue(req, 'x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function hashClientIp(ip: string, secret: string): string {
  return createHmac('sha256', secret).update(`ip:${ip}`).digest('hex');
}

export async function verifyBearerUserId(
  req: ApiReq,
  admin: SupabaseClient,
): Promise<string | null> {
  const bearer =
    getHeaderValue(req, 'authorization') ?? getHeaderValue(req, 'Authorization');
  if (!bearer || !bearer.startsWith('Bearer ')) return null;
  const token = bearer.slice(7).trim();
  if (!token) return null;

  try {
    const { data } = await admin.auth.getUser(token);
    return data?.user?.id ?? null;
  } catch {
    return null;
  }
}

export function signHmacToken(
  payload: Record<string, unknown>,
  secret: string,
): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const sig = createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifyHmacToken<T>(token: string, secret: string): T | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;

  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const json = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export function sanitizeText(
  value: unknown,
  maxLen: number,
  fallback: string,
): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}
