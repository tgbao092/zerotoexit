import { createClient } from '@supabase/supabase-js';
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

interface SubmitRunRequestBody {
  profile?: {
    founderName?: string;
    companyName?: string;
    industry?: IndustryId;
    gameMode?: GameMode;
    difficulty?: DifficultyLevel;
  };
  seed?: string;
  initialGameMode?: GameMode;
  difficulty?: DifficultyLevel;
  initialMarketSentiment?: MarketSentimentId | null;
  challengeDate?: string | null;
  commands?: ReplayCommand[];
  decisionTimesMs?: Record<number, number>;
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

function sanitizeText(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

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

export default async function handler(
  req: {
    method?: string;
    headers?: Record<string, string | string[] | undefined>;
    body?: unknown;
  },
  res: {
    status: (code: number) => { json: (body: unknown) => void };
    setHeader: (name: string, value: string) => void;
  },
): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  const supabaseUrl =
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    res.status(503).json({
      ok: false,
      reason: 'server_not_configured',
      error: 'Server verification credentials are not configured.',
    });
    return;
  }

  let body: SubmitRunRequestBody;
  try {
    body =
      typeof req.body === 'string'
        ? (JSON.parse(req.body) as SubmitRunRequestBody)
        : ((req.body ?? {}) as SubmitRunRequestBody);
  } catch {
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

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let verifiedUserId: string | null = null;
  const authHeader = req.headers?.authorization ?? req.headers?.Authorization;
  const bearer = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (typeof bearer === 'string' && bearer.startsWith('Bearer ')) {
    const token = bearer.slice(7).trim();
    if (token) {
      const { data } = await admin.auth.getUser(token);
      if (data?.user?.id) {
        verifiedUserId = data.user.id;
      }
    }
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
