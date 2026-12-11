import { randomBytes, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type ApiReq,
  type ApiRes,
  checkMemoryRateLimit,
  extractClientIp,
  getMissingServerEnvVars,
  getSigningSecret,
  getSupabaseAdmin,
  hashClientIp,
  isPayloadTooLarge,
  SEED_TTL_MS,
  signHmacToken,
  verifyBearerUserId,
} from './_lib/serverAuth.js';

const EXPIRED_CLEANUP_INTERVAL_MS = 10 * 60 * 1000;
let lastExpiredCleanupMs = 0;

async function cleanupExpiredSeedTokens(
  admin: SupabaseClient,
  nowMs: number,
): Promise<void> {
  if (nowMs - lastExpiredCleanupMs < EXPIRED_CLEANUP_INTERVAL_MS) return;
  lastExpiredCleanupMs = nowMs;
  try {
    const table = admin.from('run_seed_tokens') as unknown as {
      delete?: () => { lt: (col: string, val: string) => Promise<unknown> };
    };
    if (typeof table.delete === 'function') {
      await table.delete().lt('expires_at', new Date(nowMs).toISOString());
    }
  } catch {
    // Best-effort cleanup; never fail seed issuance
  }
}

interface RateLimitRule {
  column: 'user_id' | 'ip_hash';
  value: string;
  windowMs: number;
  limit: number;
}

function formatSeedDbError(
  err: { code?: string; message?: string } | null | undefined,
  fallback: string,
): string {
  if (err?.code === '42P01' || err?.code === 'PGRST205') {
    return 'Thiếu bảng run_seed_tokens trên Supabase (cần chạy migration 003_seed_tokens_and_multiplayer_hardening.sql).';
  }
  const msg = typeof err?.message === 'string' ? err.message.trim() : '';
  if (msg) return msg;
  return err?.code ? `${fallback} (${err.code})` : fallback;
}

class SeedDbError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

async function isRateLimited(
  admin: SupabaseClient,
  rules: RateLimitRule[],
  nowMs: number,
): Promise<boolean> {
  for (const rule of rules) {
    const sinceIso = new Date(nowMs - rule.windowMs).toISOString();
    const { count, error } = await admin
      .from('run_seed_tokens')
      .select('id', { count: 'exact' })
      .eq(rule.column, rule.value)
      .gte('created_at', sinceIso)
      .limit(0);

    if (error) {
      const errCode = (error as { code?: string }).code;
      throw new SeedDbError(
        formatSeedDbError(
          { code: errCode, message: error.message },
          'Failed to check rate limit.',
        ),
        errCode,
      );
    }
    if ((count ?? 0) >= rule.limit) {
      return true;
    }
  }
  return false;
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, reason: 'method_not_allowed', error: 'Method Not Allowed' });
    return;
  }

  try {
    if (isPayloadTooLarge(req, 16 * 1024)) {
      res.status(413).json({
        ok: false,
        reason: 'payload_too_large',
        error: 'Request payload too large.',
      });
      return;
    }

    const clientIp = extractClientIp(req);
    const nowMs = Date.now();
    if (checkMemoryRateLimit(`start:${clientIp}`, 40, 60_000, nowMs)) {
      res.status(429).json({
        ok: false,
        reason: 'rate_limited',
        error:
          'Bạn đang tạo ván mới quá nhanh. Vui lòng thử lại sau vài phút.',
      });
      return;
    }

    const admin = getSupabaseAdmin();
    const secret = getSigningSecret();
    if (!admin || !secret) {
      const missingEnv = getMissingServerEnvVars(true);
      console.error('[api/start-run] server_not_configured', { missingEnv });
      res.status(503).json({
        ok: false,
        reason: 'server_not_configured',
        error: 'Server seed signing credentials are not configured.',
      });
      return;
    }

    const verifiedUserId = await verifyBearerUserId(req, admin);
    const ipHash = hashClientIp(clientIp, secret);

    const rules: RateLimitRule[] = [
      { column: 'ip_hash', value: ipHash, windowMs: 10 * 60 * 1000, limit: 30 },
      { column: 'ip_hash', value: ipHash, windowMs: 60 * 60 * 1000, limit: 100 },
    ];
    if (verifiedUserId) {
      rules.unshift(
        { column: 'user_id', value: verifiedUserId, windowMs: 10 * 60 * 1000, limit: 20 },
        { column: 'user_id', value: verifiedUserId, windowMs: 60 * 60 * 1000, limit: 60 },
      );
    }

    try {
      const limited = await isRateLimited(admin, rules, nowMs);
      if (limited) {
        res.status(429).json({
          ok: false,
          reason: 'rate_limited',
          error:
            'Bạn đang tạo ván mới quá nhanh. Vui lòng thử lại sau vài phút.',
        });
        return;
      }
    } catch (err) {
      const errCode = err instanceof SeedDbError ? err.code : undefined;
      const errMsg = formatSeedDbError(
        {
          code: errCode,
          message: err instanceof Error ? err.message : String(err),
        },
        'Failed to check rate limit.',
      );
      console.error('[api/start-run] rate_limit_db_error', {
        code: errCode ?? null,
        message: errMsg,
      });
      res.status(500).json({
        ok: false,
        reason: 'seed_token_db_error',
        error: errMsg,
      });
      return;
    }

    const tokenId = randomUUID();
    const seed = `ZTE-${randomBytes(8).toString('hex').toUpperCase()}`;
    const expiresAt = new Date(nowMs + SEED_TTL_MS);

    const { error: insertErr } = await admin.from('run_seed_tokens').insert({
      id: tokenId,
      seed,
      user_id: verifiedUserId,
      ip_hash: ipHash,
      expires_at: expiresAt.toISOString(),
    });

    if (insertErr) {
      const errCode = (insertErr as { code?: string }).code;
      const errMsg = formatSeedDbError(
        { code: errCode, message: insertErr.message },
        'Failed to issue run seed.',
      );
      console.error('[api/start-run] seed_token_insert_error', {
        code: errCode ?? null,
        message: errMsg,
      });
      res.status(500).json({
        ok: false,
        reason: 'seed_token_db_error',
        error: errMsg,
      });
      return;
    }

    const seedToken = signHmacToken(
      {
        typ: 'run_seed',
        tid: tokenId,
        seed,
        uid: verifiedUserId,
        exp: expiresAt.getTime(),
      },
      secret,
    );

    void cleanupExpiredSeedTokens(admin, nowMs);

    res.status(200).json({
      ok: true,
      seed,
      seedToken,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    console.error('[api/start-run] unexpected_error', {
      message: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({
      ok: false,
      reason: 'unexpected_error',
      error: 'Internal server error while issuing run seed.',
    });
  }
}
