/// <reference path="./node-globals.d.ts" />
import { randomBytes, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type ApiReq,
  type ApiRes,
  extractClientIp,
  getSigningSecret,
  getSupabaseAdmin,
  hashClientIp,
  SEED_TTL_MS,
  signHmacToken,
  verifyBearerUserId,
} from './_lib/serverAuth';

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

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  const admin = getSupabaseAdmin();
  const secret = getSigningSecret();
  if (!admin || !secret) {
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
    res.status(500).json({
      ok: false,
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
    res.status(500).json({
      ok: false,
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
}
