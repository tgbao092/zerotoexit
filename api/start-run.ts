import { randomBytes, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type ApiReq,
  type ApiRes,
  extractClientIp,
  getMissingServerEnvVars,
  getSigningSecret,
  getSupabaseAdmin,
  hashClientIp,
  SEED_TTL_MS,
  signHmacToken,
  verifyBearerUserId,
} from './_lib/serverAuth.js';

interface RateLimitRule {
  column: 'user_id' | 'ip_hash';
  value: string;
  windowMs: number;
  limit: number;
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
      .select('id', { count: 'exact', head: true })
      .eq(rule.column, rule.value)
      .gte('created_at', sinceIso);

    if (error) {
      throw new Error(error.message);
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
    const ipHash = hashClientIp(extractClientIp(req), secret);
    const nowMs = Date.now();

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
      console.error('[api/start-run] rate_limit_db_error', {
        message: err instanceof Error ? err.message : String(err),
      });
      res.status(500).json({
        ok: false,
        reason: 'seed_token_db_error',
        error:
          err instanceof Error ? err.message : 'Failed to check rate limit.',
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
      console.error('[api/start-run] seed_token_insert_error', {
        code: (insertErr as { code?: string }).code ?? null,
        message: insertErr.message ?? 'Failed to issue run seed.',
      });
      res.status(500).json({
        ok: false,
        reason: 'seed_token_db_error',
        error: insertErr.message ?? 'Failed to issue run seed.',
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
