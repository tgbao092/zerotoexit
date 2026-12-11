import { INDUSTRIES, MAX_VALUATION } from '../src/engine/constants.js';
import {
  getDailyChallengeConfig,
  getUtcDateString,
} from '../src/engine/daily.js';
import { replayGameRun } from '../src/engine/simulation.js';
import type {
  DifficultyLevel,
  GameMode,
  IndustryId,
  MarketSentimentId,
  ReplayCommand,
} from '../src/engine/types.js';
import {
  type ApiReq,
  type ApiRes,
  checkMemoryRateLimit,
  extractClientIp,
  getMissingServerEnvVars,
  getSigningSecret,
  getSupabaseAdmin,
  isPayloadTooLarge,
  parseJsonBody,
  sanitizeText,
  verifyBearerUserId,
  verifyHmacToken,
} from './_lib/serverAuth.js';

interface SubmitRunRequestBody {
  profile?: {
    founderName?: string;
    companyName?: string;
    industry?: IndustryId;
    gameMode?: GameMode;
    difficulty?: DifficultyLevel;
  };
  seed?: string;
  seedToken?: string | null;
  initialGameMode?: GameMode;
  difficulty?: DifficultyLevel;
  initialMarketSentiment?: MarketSentimentId | null;
  challengeDate?: string | null;
  commands?: ReplayCommand[];
  decisionTimesMs?: Record<number, number>;
}

interface RunSeedTokenPayload {
  typ?: string;
  tid?: string;
  seed?: string;
  uid?: string | null;
  exp?: number;
}

const VALID_INDUSTRIES = new Set<IndustryId>([
  'saas_ai',
  'fintech',
  'commerce',
  'edtech_health',
]);

const VALID_SENTIMENTS = new Set<MarketSentimentId>([
  'tech_wave',
  'capital_boom',
  'macro_caution',
]);

function mapEndingStatus(
  endgame: NonNullable<ReturnType<typeof replayGameRun>['endgame']>,
): 'bankrupt' | 'burnout' | 'sme' | 'acquired' | 'ipo' {
  if (!endgame.victory) {
    return endgame.failureReason === 'burnout' ? 'burnout' : 'bankrupt';
  }
  if (endgame.exitTier === 'ipo') return 'ipo';
  if (endgame.exitTier === 'acquisition') return 'acquired';
  return 'sme';
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, reason: 'method_not_allowed', error: 'Method Not Allowed' });
    return;
  }

  try {
    if (isPayloadTooLarge(req, 256 * 1024)) {
      res.status(413).json({
        ok: false,
        reason: 'payload_too_large',
        error: 'Request payload too large.',
      });
      return;
    }

    const clientIp = extractClientIp(req);
    if (checkMemoryRateLimit(`submit:${clientIp}`, 20, 60_000)) {
      res.status(429).json({
        ok: false,
        reason: 'rate_limited',
        error: 'Bạn gửi kết quả quá nhanh. Vui lòng thử lại sau ít phút.',
      });
      return;
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      const missingEnv = getMissingServerEnvVars(false);
      console.error('[api/submit-run] server_not_configured', { missingEnv });
      res.status(503).json({
        ok: false,
        reason: 'server_not_configured',
        error: 'Server verification credentials are not configured.',
      });
      return;
    }

    const body = parseJsonBody<SubmitRunRequestBody>(req);
    if (!body) {
      res.status(400).json({ ok: false, reason: 'invalid_json', error: 'Invalid JSON body.' });
      return;
    }

    if (
      !Array.isArray(body.commands) ||
      body.commands.length === 0 ||
      body.commands.length > 1500
    ) {
      res.status(400).json({
        ok: false,
        reason: 'invalid_commands',
        error: 'Invalid replay commands.',
      });
      return;
    }

    if (body.commands.some((cmd) => cmd?.type === 'mp_auction_outcome')) {
      res.status(400).json({
        ok: false,
        reason: 'multiplayer_not_allowed',
        error: 'Multiplayer auction commands cannot be submitted to solo leaderboard.',
      });
      return;
    }

    let validatedChallengeDate: string | null = null;
    let effectiveIndustry: IndustryId | undefined = body.profile?.industry;
    let effectiveGameMode: GameMode =
      body.initialGameMode === 'endless' || body.initialGameMode === 'standard'
        ? body.initialGameMode
        : body.profile?.gameMode === 'endless'
          ? 'endless'
          : 'standard';
    let effectiveDifficulty: DifficultyLevel =
      body.difficulty === 'hard' || body.profile?.difficulty === 'hard'
        ? 'hard'
        : 'standard';
    let effectiveSeed = typeof body.seed === 'string' ? body.seed.trim() : '';
    let effectiveSentiment: MarketSentimentId | null =
      body.initialMarketSentiment &&
      VALID_SENTIMENTS.has(body.initialMarketSentiment)
        ? body.initialMarketSentiment
        : null;

    if (typeof body.challengeDate === 'string' && body.challengeDate.trim()) {
      const rawDate = body.challengeDate.trim();
      const todayUtc = getUtcDateString();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || rawDate !== todayUtc) {
        res.status(400).json({
          ok: false,
          reason: 'invalid_challenge_date',
          error: 'Daily Challenge đã hết hạn hoặc ngày không hợp lệ.',
        });
        return;
      }
      const daily = getDailyChallengeConfig(rawDate);
      validatedChallengeDate = daily.challengeDate;
      effectiveIndustry = daily.industry;
      effectiveGameMode = 'standard';
      effectiveDifficulty = 'standard';
      effectiveSeed = daily.seed;
      effectiveSentiment = daily.marketSentiment;
    }

    if (!effectiveIndustry || !VALID_INDUSTRIES.has(effectiveIndustry)) {
      res.status(400).json({
        ok: false,
        reason: 'invalid_industry',
        error: 'Invalid industry.',
      });
      return;
    }

    if (!effectiveSeed || effectiveSeed.length > 80) {
      res.status(400).json({
        ok: false,
        reason: 'invalid_seed',
        error: 'Missing or invalid seed.',
      });
      return;
    }

    const verifiedUserId = await verifyBearerUserId(req, admin);
    let verifiedTokenId: string | null = null;

    // Daily Challenge requires authenticated account (1 official attempt per UTC day)
    if (validatedChallengeDate && !verifiedUserId) {
      res.status(401).json({
        ok: false,
        reason: 'auth_required',
        error: 'Cần đăng nhập để ghi điểm Daily Challenge lên Bảng xếp hạng.',
      });
      return;
    }

    // Normal runs (non-Daily Challenge) require a valid, unconsumed one-time seedToken
    if (!validatedChallengeDate) {
      const secret = getSigningSecret();
      if (!secret) {
        const missingEnv = getMissingServerEnvVars(true);
        console.error('[api/submit-run] server_not_configured', { missingEnv });
        res.status(503).json({
          ok: false,
          reason: 'server_not_configured',
          error: 'Server seed signing credentials are not configured.',
        });
        return;
      }

      const rawToken =
        typeof body.seedToken === 'string' ? body.seedToken.trim() : '';
      if (!rawToken) {
        console.warn('[api/submit-run] missing_seed_token', {
          seedPrefix: effectiveSeed.slice(0, 8),
          hasUser: Boolean(verifiedUserId),
        });
        res.status(400).json({
          ok: false,
          reason: 'missing_seed_token',
          error:
            'Ván chơi thiếu chữ ký seed từ server nên không thể ghi lên Bảng xếp hạng.',
        });
        return;
      }

      const tokenPayload = verifyHmacToken<RunSeedTokenPayload>(rawToken, secret);
      const tokenInvalidCause = !tokenPayload
        ? 'bad_signature_or_malformed'
        : tokenPayload.typ !== 'run_seed'
          ? 'wrong_type'
          : typeof tokenPayload.tid !== 'string' || !tokenPayload.tid
            ? 'missing_tid'
            : tokenPayload.seed !== effectiveSeed
              ? 'seed_mismatch'
              : typeof tokenPayload.exp !== 'number'
                ? 'missing_exp'
                : Date.now() > tokenPayload.exp
                  ? 'hmac_expired'
                  : null;

      if (tokenInvalidCause || !tokenPayload || !tokenPayload.tid) {
        console.warn('[api/submit-run] invalid_seed_token', {
          cause: tokenInvalidCause,
          seedPrefix: effectiveSeed.slice(0, 8),
        });
        res.status(400).json({
          ok: false,
          reason: 'invalid_seed_token',
          error: 'Chữ ký seed không hợp lệ hoặc đã hết hạn.',
        });
        return;
      }

      if (
        tokenPayload.uid !== undefined &&
        tokenPayload.uid !== null &&
        tokenPayload.uid !== verifiedUserId
      ) {
        console.warn('[api/submit-run] seed_token_user_mismatch', {
          tokenId: tokenPayload.tid,
          hasTokenUser: Boolean(tokenPayload.uid),
          hasBearerUser: Boolean(verifiedUserId),
        });
        res.status(403).json({
          ok: false,
          reason: 'seed_token_user_mismatch',
          error: 'Seed không thuộc tài khoản đang đăng nhập.',
        });
        return;
      }

      const { data: seedRow, error: seedLookupErr } = await admin
        .from('run_seed_tokens')
        .select('id, consumed_at, expires_at')
        .eq('id', tokenPayload.tid)
        .eq('seed', effectiveSeed)
        .maybeSingle();

      if (seedLookupErr) {
        console.error('[api/submit-run] seed_token_db_error', {
          tokenId: tokenPayload.tid,
          code: (seedLookupErr as { code?: string }).code ?? null,
          message: seedLookupErr.message,
        });
        res.status(500).json({
          ok: false,
          reason: 'seed_token_db_error',
          error: 'Lỗi truy vấn xác thực seed trên cơ sở dữ liệu.',
        });
        return;
      }

      if (!seedRow) {
        console.warn('[api/submit-run] seed_token_not_found', {
          tokenId: tokenPayload.tid,
          seedPrefix: effectiveSeed.slice(0, 8),
        });
        res.status(400).json({
          ok: false,
          reason: 'seed_token_not_found',
          error: 'Không tìm thấy seed hợp lệ trên hệ thống.',
        });
        return;
      }

      if (seedRow.consumed_at) {
        console.warn('[api/submit-run] seed_token_consumed', {
          tokenId: tokenPayload.tid,
        });
        res.status(400).json({
          ok: false,
          reason: 'seed_token_consumed',
          error: 'Seed của ván chơi này đã được sử dụng trước đó.',
        });
        return;
      }

      if (Date.parse(String(seedRow.expires_at)) <= Date.now()) {
        console.warn('[api/submit-run] seed_token_expired', {
          tokenId: tokenPayload.tid,
        });
        res.status(400).json({
          ok: false,
          reason: 'seed_token_expired',
          error: 'Seed của ván chơi này đã hết hạn.',
        });
        return;
      }

      verifiedTokenId = tokenPayload.tid;
    }

    let verifiedGame;
    try {
      verifiedGame = replayGameRun({
        industry: effectiveIndustry,
        gameMode: effectiveGameMode,
        difficulty: effectiveDifficulty,
        seed: effectiveSeed,
        marketSentiment: effectiveSentiment,
        challengeDate: validatedChallengeDate,
        commands: body.commands,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Replay verification failed.';
      console.warn('[api/submit-run] replay_failed', {
        industry: effectiveIndustry,
        gameMode: effectiveGameMode,
        difficulty: effectiveDifficulty,
        commandsCount: body.commands.length,
        message,
      });
      res.status(400).json({
        ok: false,
        reason: 'replay_failed',
        error: message,
      });
      return;
    }

    if (verifiedGame.phase !== 'gameover' || !verifiedGame.endgame) {
      console.warn('[api/submit-run] replay_not_gameover', {
        phase: verifiedGame.phase,
        quarter: verifiedGame.quarter,
        commandsCount: body.commands.length,
      });
      res.status(400).json({
        ok: false,
        reason: 'replay_not_gameover',
        error: 'Replayed run has not reached endgame.',
      });
      return;
    }

    // Daily Challenge: record only the first valid official attempt per account per UTC day
    if (validatedChallengeDate && verifiedUserId) {
      const { data: existingDaily } = await admin
        .from('startup_runs')
        .select('id, final_valuation, ending_status')
        .eq('user_id', verifiedUserId)
        .eq('challenge_date', validatedChallengeDate)
        .maybeSingle();

      if (existingDaily?.id) {
        res.status(200).json({
          ok: true,
          runId: existingDaily.id,
          alreadyRecorded: true,
          verifiedValuation: existingDaily.final_valuation,
          endingStatus: existingDaily.ending_status,
        });
        return;
      }
    }

    // Atomically consume the one-time seed token before inserting into startup_runs
    if (verifiedTokenId) {
      const nowIso = new Date().toISOString();
      const { data: consumedRow, error: consumeErr } = await admin
        .from('run_seed_tokens')
        .update({ consumed_at: nowIso })
        .eq('id', verifiedTokenId)
        .eq('seed', effectiveSeed)
        .is('consumed_at', null)
        .gt('expires_at', nowIso)
        .select('id')
        .maybeSingle();

      if (consumeErr) {
        console.error('[api/submit-run] seed_token_consume_db_error', {
          tokenId: verifiedTokenId,
          code: (consumeErr as { code?: string }).code ?? null,
          message: consumeErr.message,
        });
        res.status(500).json({
          ok: false,
          reason: 'seed_token_db_error',
          error: 'Lỗi cập nhật trạng thái seed trên cơ sở dữ liệu.',
        });
        return;
      }

      if (!consumedRow?.id) {
        console.warn('[api/submit-run] seed_token_consume_conflict', {
          tokenId: verifiedTokenId,
        });
        res.status(409).json({
          ok: false,
          reason: 'seed_token_consume_conflict',
          error: 'Seed của ván chơi này đã được sử dụng hoặc hết hạn.',
        });
        return;
      }
    }

    const founderName = sanitizeText(body.profile?.founderName, 80, 'Founder');
    const companyName = sanitizeText(
      body.profile?.companyName,
      80,
      'Zero-to-Exit Startup',
    );
    const industryName = sanitizeText(
      INDUSTRIES[effectiveIndustry]?.name,
      50,
      'SaaS / AI',
    );
    const endingStatus = mapEndingStatus(verifiedGame.endgame);
    const finalValuation = Math.max(
      0,
      Math.min(MAX_VALUATION, Math.round(verifiedGame.endgame.valuation)),
    );
    const founderEquityPct = Number(
      Math.max(0, Math.min(100, verifiedGame.equity)).toFixed(2),
    );

    const { data: runRow, error: runErr } = await admin
      .from('startup_runs')
      .insert({
        user_id: verifiedUserId,
        founder_name: founderName,
        company_name: companyName,
        industry: industryName,
        game_mode: verifiedGame.gameMode,
        challenge_date: validatedChallengeDate,
        quarters_survived: Math.max(
          1,
          Math.min(1000, verifiedGame.endgame.quartersSurvived),
        ),
        ending_status: endingStatus,
        final_valuation: finalValuation,
        founder_equity_pct: founderEquityPct,
      })
      .select('id')
      .single();

    if (runErr || !runRow?.id) {
      console.error('[api/submit-run] startup_runs_insert_failed', {
        code: (runErr as { code?: string } | null)?.code ?? null,
        message: runErr?.message ?? 'Failed to insert verified run.',
      });
      if (verifiedTokenId) {
        try {
          await admin
            .from('run_seed_tokens')
            .update({ consumed_at: null })
            .eq('id', verifiedTokenId);
        } catch {
          // Best-effort rollback only
        }
      }
      res.status(500).json({
        ok: false,
        reason: 'db_insert_failed',
        error: runErr?.message ?? 'Failed to insert verified run.',
      });
      return;
    }

    const decisionTimesMs =
      body.decisionTimesMs && typeof body.decisionTimesMs === 'object'
        ? body.decisionTimesMs
        : {};

    const logs = verifiedGame.history
      .filter((snap) => snap.quarter >= 1)
      .map((snap) => {
        const rawMs = decisionTimesMs[snap.quarter];
        const safeMs =
          typeof rawMs === 'number' && Number.isFinite(rawMs)
            ? Math.max(0, Math.min(2_147_483_647, Math.round(rawMs)))
            : 0;
        return {
          run_id: runRow.id,
          user_id: verifiedUserId,
          founder_name: founderName,
          quarter_number: snap.quarter,
          cash_balance: Math.round(snap.cash),
          revenue: Math.max(0, Math.round(snap.revenue)),
          burn_rate: Math.max(0, Math.round(snap.burnRate)),
          product_score: Math.max(
            0,
            Math.min(100, Math.round(snap.productScore)),
          ),
          morale: Math.max(0, Math.min(100, Math.round(snap.morale))),
          decisions_made: {
            actions: [...snap.actionsTaken],
            event_choice: (snap.eventChoiceLabel ?? '').slice(0, 200),
          },
          event_triggered: (snap.eventTitle ?? '').slice(0, 200),
          decision_time_ms: safeMs,
        };
      });

    if (logs.length > 0) {
      const { error: logErr } = await admin.from('quarterly_logs').insert(logs);
      if (logErr) {
        console.error('[api/submit-run] quarterly_logs_insert_failed', {
          runId: runRow.id,
          code: (logErr as { code?: string }).code ?? null,
          message: logErr.message,
        });
        res.status(500).json({
          ok: false,
          reason: 'db_insert_failed',
          error: logErr.message,
        });
        return;
      }
    }

    res.status(200).json({
      ok: true,
      runId: runRow.id,
      verifiedValuation: finalValuation,
      endingStatus,
    });
  } catch (err) {
    console.error('[api/submit-run] unexpected_error', {
      message: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({
      ok: false,
      reason: 'unexpected_error',
      error: 'Internal server error while verifying run.',
    });
  }
}
