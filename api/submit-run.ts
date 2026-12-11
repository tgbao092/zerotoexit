import { INDUSTRIES, MAX_VALUATION } from '../src/engine/constants';
import {
  getDailyChallengeConfig,
  getUtcDateString,
} from '../src/engine/daily';
import { replayGameRun } from '../src/engine/simulation';
import type {
  DifficultyLevel,
  GameMode,
  IndustryId,
  MarketSentimentId,
  ReplayCommand,
} from '../src/engine/types';
import {
  type ApiReq,
  type ApiRes,
  getSigningSecret,
  getSupabaseAdmin,
  parseJsonBody,
  sanitizeText,
  verifyBearerUserId,
  verifyHmacToken,
} from './_lib/serverAuth';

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

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({
      ok: false,
      reason: 'server_not_configured',
      error: 'Server verification credentials are not configured.',
    });
    return;
  }

  const body = parseJsonBody<SubmitRunRequestBody>(req);
  if (!body) {
    res.status(400).json({ ok: false, error: 'Invalid JSON body.' });
    return;
  }

  if (
    !Array.isArray(body.commands) ||
    body.commands.length === 0 ||
    body.commands.length > 1500
  ) {
    res.status(400).json({ ok: false, error: 'Invalid replay commands.' });
    return;
  }

  if (body.commands.some((cmd) => cmd?.type === 'mp_auction_outcome')) {
    res.status(400).json({
      ok: false,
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
    res.status(400).json({ ok: false, error: 'Invalid industry.' });
    return;
  }

  if (!effectiveSeed || effectiveSeed.length > 80) {
    res.status(400).json({ ok: false, error: 'Missing or invalid seed.' });
    return;
  }

  const verifiedUserId = await verifyBearerUserId(req, admin);
  let verifiedTokenId: string | null = null;

  // Daily Challenge requires authenticated account (1 official attempt per UTC day)
  if (validatedChallengeDate && !verifiedUserId) {
    res.status(401).json({
      ok: false,
      error: 'Cần đăng nhập để ghi điểm Daily Challenge lên Bảng xếp hạng.',
    });
    return;
  }

  // Normal runs (non-Daily Challenge) require a valid, unconsumed one-time seedToken
  if (!validatedChallengeDate) {
    const secret = getSigningSecret();
    if (!secret) {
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
      res.status(400).json({
        ok: false,
        error:
          'Ván chơi thiếu chữ ký seed từ server nên không thể ghi lên Bảng xếp hạng.',
      });
      return;
    }

    const tokenPayload = verifyHmacToken<RunSeedTokenPayload>(rawToken, secret);
    if (
      !tokenPayload ||
      tokenPayload.typ !== 'run_seed' ||
      typeof tokenPayload.tid !== 'string' ||
      !tokenPayload.tid ||
      tokenPayload.seed !== effectiveSeed ||
      typeof tokenPayload.exp !== 'number' ||
      Date.now() > tokenPayload.exp
    ) {
      res.status(400).json({
        ok: false,
        error: 'Chữ ký seed không hợp lệ hoặc đã hết hạn.',
      });
      return;
    }

    if (
      tokenPayload.uid !== undefined &&
      tokenPayload.uid !== null &&
      tokenPayload.uid !== verifiedUserId
    ) {
      res.status(403).json({
        ok: false,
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

    if (seedLookupErr || !seedRow) {
      res.status(400).json({
        ok: false,
        error: 'Không tìm thấy seed hợp lệ trên hệ thống.',
      });
      return;
    }

    if (seedRow.consumed_at) {
      res.status(400).json({
        ok: false,
        error: 'Seed của ván chơi này đã được sử dụng trước đó.',
      });
      return;
    }

    if (Date.parse(String(seedRow.expires_at)) <= Date.now()) {
      res.status(400).json({
        ok: false,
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
    res.status(400).json({
      ok: false,
      error:
        err instanceof Error ? err.message : 'Replay verification failed.',
    });
    return;
  }

  if (verifiedGame.phase !== 'gameover' || !verifiedGame.endgame) {
    res.status(400).json({
      ok: false,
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

    if (consumeErr || !consumedRow?.id) {
      res.status(409).json({
        ok: false,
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
    res.status(500).json({
      ok: false,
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
      res.status(500).json({
        ok: false,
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
}
