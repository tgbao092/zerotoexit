import { INDUSTRIES } from '../engine/constants';
import type {
  ActionId,
  DifficultyLevel,
  EndgameReport,
  GameMode,
  GameState,
  IndustryId,
  QuarterSnapshot,
} from '../engine/types';
import { isSupabaseConfigured, supabase } from './supabase';

export type EndingStatus = 'bankrupt' | 'burnout' | 'sme' | 'acquired' | 'ipo';

export interface RunProfile {
  founderName: string;
  companyName: string;
  industry: IndustryId;
  gameMode?: GameMode;
  difficulty?: DifficultyLevel;
  challengeDate?: string | null;
}

export interface StartupRunInsert {
  user_id: string | null;
  founder_name: string;
  company_name: string;
  industry: string;
  game_mode: GameMode;
  challenge_date?: string | null;
  quarters_survived: number;
  ending_status: EndingStatus;
  final_valuation: number;
  founder_equity_pct: number;
}

export interface QuarterlyLogInsert {
  run_id: string;
  user_id: string | null;
  founder_name: string;
  quarter_number: number;
  cash_balance: number;
  revenue: number;
  burn_rate: number;
  product_score: number;
  morale: number;
  decisions_made: {
    actions: ActionId[];
    event_choice: string;
  };
  event_triggered: string;
  decision_time_ms: number;
}

export interface LeaderboardEntry {
  id: string;
  user_id?: string | null;
  founder_name: string;
  company_name: string;
  industry: string;
  game_mode?: GameMode;
  challenge_date?: string | null;
  quarters_survived: number;
  ending_status: EndingStatus;
  final_valuation: number;
  founder_equity_pct: number;
  created_at: string;
}

export interface QuarterlyLogEntry {
  id: string;
  run_id: string;
  quarter_number: number;
  cash_balance: number;
  revenue: number;
  burn_rate: number;
  product_score: number;
  morale: number;
  decisions_made: {
    actions?: ActionId[];
    event_choice?: string;
  };
  event_triggered: string;
  decision_time_ms: number;
}

export type SaveRunResult =
  | { ok: true; runId: string }
  | { ok: false; reason: 'not_configured' | 'invalid_state' | 'error'; message?: string };

export type FetchLeaderboardResult =
  | { ok: true; data: LeaderboardEntry[] }
  | {
      ok: false;
      reason: 'not_configured' | 'error';
      message?: string;
      data: LeaderboardEntry[];
    };

export type FetchQuarterlyLogsResult =
  | { ok: true; data: QuarterlyLogEntry[] }
  | {
      ok: false;
      reason: 'not_configured' | 'error';
      message?: string;
      data: QuarterlyLogEntry[];
    };

function sanitizeText(value: string, maxLen: number, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function mapEndingStatus(endgame: EndgameReport): EndingStatus {
  if (!endgame.victory) {
    return endgame.failureReason === 'burnout' ? 'burnout' : 'bankrupt';
  }
  if (endgame.exitTier === 'ipo') return 'ipo';
  if (endgame.exitTier === 'acquisition') return 'acquired';
  return 'sme';
}

export function buildRunPayload(
  profile: RunProfile,
  game: GameState,
  userId: string | null = null,
): StartupRunInsert {
  if (!game.endgame) {
    throw new Error('Cannot build run payload before endgame is reached.');
  }

  const industryName =
    INDUSTRIES[game.industry]?.name ??
    INDUSTRIES[profile.industry]?.name ??
    'SaaS / AI';

  const challengeDate = game.challengeDate ?? profile.challengeDate ?? null;

  return {
    user_id: userId,
    founder_name: sanitizeText(profile.founderName, 80, 'Founder'),
    company_name: sanitizeText(profile.companyName, 80, 'Zero-to-Exit Startup'),
    industry: sanitizeText(industryName, 50, 'SaaS / AI'),
    game_mode: game.gameMode ?? profile.gameMode ?? 'standard',
    ...(challengeDate ? { challenge_date: challengeDate } : {}),
    quarters_survived: Math.max(1, Math.min(1000, game.endgame.quartersSurvived)),
    ending_status: mapEndingStatus(game.endgame),
    final_valuation: Math.max(
      0,
      Math.min(1_000_000_000_000, Math.round(game.endgame.valuation)),
    ),
    founder_equity_pct: Number(
      Math.max(0, Math.min(100, game.equity)).toFixed(2),
    ),
  };
}

const MAX_PG_INT32 = 2_147_483_647;

export function buildQuarterlyLogPayloads(
  runId: string,
  profile: RunProfile,
  history: QuarterSnapshot[],
  decisionTimesMs: Record<number, number>,
  userId: string | null = null,
): QuarterlyLogInsert[] {
  const founderName = sanitizeText(profile.founderName, 80, 'Founder');

  return history
    .filter((snap) => snap.quarter >= 1)
    .map((snap) => {
      const rawMs = decisionTimesMs[snap.quarter];
      const safeMs =
        typeof rawMs === 'number' && Number.isFinite(rawMs)
          ? Math.max(0, Math.min(MAX_PG_INT32, Math.round(rawMs)))
          : 0;

      return {
        run_id: runId,
        user_id: userId,
        founder_name: founderName,
        quarter_number: snap.quarter,
        cash_balance: Math.round(snap.cash),
        revenue: Math.max(0, Math.round(snap.revenue)),
        burn_rate: Math.max(0, Math.round(snap.burnRate)),
        product_score: Math.max(0, Math.min(100, Math.round(snap.productScore))),
        morale: Math.max(0, Math.min(100, Math.round(snap.morale))),
        decisions_made: {
          actions: [...snap.actionsTaken],
          event_choice: (snap.eventChoiceLabel ?? '').slice(0, 200),
        },
        event_triggered: (snap.eventTitle ?? '').slice(0, 200),
        decision_time_ms: safeMs,
      };
    });
}

export async function saveCompletedRun(
  profile: RunProfile,
  game: GameState,
  decisionTimesMs: Record<number, number>,
  userId: string | null = null,
): Promise<SaveRunResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, reason: 'not_configured' };
  }
  if (!game.endgame || game.phase !== 'gameover') {
    return {
      ok: false,
      reason: 'invalid_state',
      message: 'Ván chơi chưa kết thúc.',
    };
  }

  try {
    // Prefer server-side replay verification (/api/submit-run) when replayLog is available
    // Skip deterministic single-player replay if run included live PvP multiplayer auction transfers
    if (
      !game.hasMultiplayerInteraction &&
      Array.isArray(game.replayLog) &&
      game.replayLog.length > 0 &&
      typeof fetch === 'function'
    ) {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (supabase.auth?.getSession) {
          const { data: sessionData } = await supabase.auth.getSession();
          const accessToken = sessionData?.session?.access_token;
          if (accessToken) {
            headers.Authorization = `Bearer ${accessToken}`;
          }
        }
        const res = await fetch('/api/submit-run', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            profile,
            seed: game.seed,
            initialGameMode:
              game.initialGameMode ?? profile.gameMode ?? 'standard',
            difficulty: game.difficulty ?? profile.difficulty ?? 'standard',
            initialMarketSentiment: game.initialMarketSentiment,
            challengeDate: game.challengeDate ?? profile.challengeDate ?? null,
            commands: game.replayLog,
            decisionTimesMs,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { ok?: boolean; runId?: string };
          if (json.ok && typeof json.runId === 'string' && json.runId) {
            return { ok: true, runId: json.runId };
          }
        } else if (res.status === 400) {
          const errJson = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          return {
            ok: false,
            reason: 'error',
            message: errJson.error ?? 'Xác thực ván chơi trên server thất bại.',
          };
        }
      } catch {
        // Fallback to direct RPC when /api/submit-run is unavailable locally
      }
    }

    const runPayload = buildRunPayload(profile, game, userId);
    const logPayloads = buildQuarterlyLogPayloads(
      'pending-tx',
      profile,
      game.history,
      decisionTimesMs,
      userId,
    ).map(({ run_id: _unused, ...rest }) => rest);

    const { data: runId, error } = await supabase.rpc('submit_completed_run', {
      run_data: runPayload,
      logs_data: logPayloads,
    });

    if (error || typeof runId !== 'string' || !runId) {
      return {
        ok: false,
        reason: 'error',
        message: error?.message ?? 'Không thể lưu dữ liệu lên Supabase.',
      };
    }

    return { ok: true, runId };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi kết nối Supabase.',
    };
  }
}

export async function fetchLeaderboard(
  limit = 20,
  gameMode?: GameMode,
  challengeDate?: string,
): Promise<FetchLeaderboardResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, reason: 'not_configured', data: [] };
  }

  const safeLimit = Number.isFinite(limit)
    ? Math.max(1, Math.min(100, Math.round(limit)))
    : 20;

  try {
    let query = supabase
      .from('startup_runs')
      .select(
        'id, user_id, founder_name, company_name, industry, game_mode, challenge_date, quarters_survived, ending_status, final_valuation, founder_equity_pct, created_at',
      );

    if (gameMode) {
      query = query.eq('game_mode', gameMode);
    }
    if (challengeDate) {
      query = query.eq('challenge_date', challengeDate);
    }

    const { data, error } = await query
      .order('final_valuation', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(safeLimit);

    if (error) {
      return {
        ok: false,
        reason: 'error',
        message: error.message,
        data: [],
      };
    }

    return { ok: true, data: (data ?? []) as LeaderboardEntry[] };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi tải bảng xếp hạng.',
      data: [],
    };
  }
}

export async function fetchUserRuns(
  userId: string,
  limit = 30,
): Promise<FetchLeaderboardResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, reason: 'not_configured', data: [] };
  }

  const safeLimit = Number.isFinite(limit)
    ? Math.max(1, Math.min(100, Math.round(limit)))
    : 30;

  try {
    const { data, error } = await supabase
      .from('startup_runs')
      .select(
        'id, user_id, founder_name, company_name, industry, game_mode, quarters_survived, ending_status, final_valuation, founder_equity_pct, created_at',
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(safeLimit);

    if (error) {
      return {
        ok: false,
        reason: 'error',
        message: error.message,
        data: [],
      };
    }

    return { ok: true, data: (data ?? []) as LeaderboardEntry[] };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi tải lịch sử ván chơi.',
      data: [],
    };
  }
}

export async function fetchRunQuarterlyLogs(
  runId: string,
): Promise<FetchQuarterlyLogsResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, reason: 'not_configured', data: [] };
  }

  try {
    const { data, error } = await supabase
      .from('quarterly_logs')
      .select(
        'id, run_id, quarter_number, cash_balance, revenue, burn_rate, product_score, morale, decisions_made, event_triggered, decision_time_ms',
      )
      .eq('run_id', runId)
      .order('quarter_number', { ascending: true });

    if (error) {
      return {
        ok: false,
        reason: 'error',
        message: error.message,
        data: [],
      };
    }

    return { ok: true, data: (data ?? []) as QuarterlyLogEntry[] };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi tải chi tiết các quý.',
      data: [],
    };
  }
}
