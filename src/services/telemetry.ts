import type {
  ActionId,
  DifficultyLevel,
  EndgameReport,
  GameMode,
  GameState,
  IndustryId,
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

export type StartServerRunResult =
  | { ok: true; seed: string; seedToken: string; expiresAt?: string }
  | {
      ok: false;
      reason: 'not_configured' | 'rate_limited' | 'error';
      message?: string;
    };

export type SaveRunResult =
  | { ok: true; runId: string }
  | {
      ok: false;
      reason: 'not_configured' | 'invalid_state' | 'missing_seed_token' | 'error';
      message?: string;
    };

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

export function mapEndingStatus(endgame: EndgameReport): EndingStatus {
  if (!endgame.victory) {
    return endgame.failureReason === 'burnout' ? 'burnout' : 'bankrupt';
  }
  if (endgame.exitTier === 'ipo') return 'ipo';
  if (endgame.exitTier === 'acquisition') return 'acquired';
  return 'sme';
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  try {
    if (supabase?.auth?.getSession) {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
    }
  } catch {
    // Fall back to guest request if local session lookup fails
  }
  return headers;
}

const START_RUN_RETRY_DELAYS_MS = [250, 600] as const;

export async function requestServerRunSeed(): Promise<StartServerRunResult> {
  if (typeof fetch !== 'function') {
    return { ok: false, reason: 'not_configured' };
  }

  const headers = await getAuthHeaders();

  for (let attempt = 0; attempt <= START_RUN_RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      const res = await fetch('/api/start-run', {
        method: 'POST',
        headers,
        body: '{}',
        cache: 'no-store',
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        seed?: string;
        seedToken?: string;
        expiresAt?: string;
        reason?: string;
        error?: string;
      };

      if (res.ok && json.ok && json.seed && json.seedToken) {
        return {
          ok: true,
          seed: json.seed,
          seedToken: json.seedToken,
          expiresAt: json.expiresAt,
        };
      }

      const apiError =
        typeof json.error === 'string' && json.error.trim()
          ? json.error.trim()
          : undefined;

      if (res.status === 429 || json.reason === 'rate_limited') {
        console.warn('[start-run]', { status: res.status, reason: json.reason });
        return {
          ok: false,
          reason: 'rate_limited',
          message:
            apiError ??
            'Bạn đang tạo ván mới quá nhanh. Vui lòng thử lại sau vài phút.',
        };
      }

      if (res.status === 503 && json.reason === 'server_not_configured') {
        console.warn('[start-run]', { status: res.status, reason: json.reason });
        return {
          ok: false,
          reason: 'not_configured',
          message: apiError ?? `Server chưa cấu hình biến môi trường (HTTP ${res.status}).`,
        };
      }

      if (res.ok && (!json.ok || !json.seed || !json.seedToken)) {
        console.warn('[start-run] invalid_200_response', {
          status: res.status,
          reason: json.reason,
        });
        return {
          ok: false,
          reason: 'error',
          message:
            apiError ??
            `Phản hồi /api/start-run không hợp lệ hoặc bị định tuyến nhầm sang SPA (HTTP ${res.status}).`,
        };
      }

      const retryDelay = START_RUN_RETRY_DELAYS_MS[attempt];
      if (retryDelay !== undefined && res.status >= 500) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        continue;
      }

      console.warn('[start-run]', {
        status: res.status,
        reason: json.reason,
        error: apiError,
      });
      return {
        ok: false,
        reason: 'error',
        message: apiError
          ? json.reason
            ? `${apiError} (${json.reason})`
            : apiError
          : `Không thể cấp seed từ server (HTTP ${res.status}${json.reason ? `: ${json.reason}` : ''}).`,
      };
    } catch (err) {
      const retryDelay = START_RUN_RETRY_DELAYS_MS[attempt];
      if (retryDelay !== undefined) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        continue;
      }
      return {
        ok: false,
        reason: 'error',
        message: err instanceof Error ? err.message : 'Lỗi kết nối /api/start-run.',
      };
    }
  }

  return {
    ok: false,
    reason: 'error',
    message: 'Không thể cấp seed từ server.',
  };
}

export async function saveCompletedRun(
  profile: RunProfile,
  game: GameState,
  decisionTimesMs: Record<number, number>,
  _userId: string | null = null,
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
  if (game.hasMultiplayerInteraction) {
    return {
      ok: false,
      reason: 'invalid_state',
      message:
        'Ván Multiplayer có tương tác PvP không gửi lên Bảng xếp hạng chơi đơn.',
    };
  }
  if (!Array.isArray(game.replayLog) || game.replayLog.length === 0) {
    return {
      ok: false,
      reason: 'invalid_state',
      message: 'Thiếu nhật ký replay để xác minh trên server.',
    };
  }
  const hasSeedToken =
    typeof game.seedToken === 'string' && game.seedToken.trim().length > 0;
  const isDailyChallenge = Boolean(
    game.challengeDate || profile.challengeDate,
  );
  if (!isDailyChallenge && !hasSeedToken) {
    return {
      ok: false,
      reason: 'missing_seed_token',
      message:
        'Ván chơi này không có chữ ký seed từ server (ván cũ hoặc khởi tạo khi offline) nên chỉ lưu cục bộ và không thể ghi lên Bảng xếp hạng toàn cục.',
    };
  }
  if (typeof fetch !== 'function') {
    return {
      ok: false,
      reason: 'error',
      message: 'Trình duyệt không hỗ trợ fetch để xác minh ván chơi.',
    };
  }

  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/submit-run', {
      method: 'POST',
      headers,
      cache: 'no-store',
      body: JSON.stringify({
        profile,
        seed: game.seed,
        seedToken: game.seedToken ?? null,
        initialGameMode:
          game.initialGameMode ?? profile.gameMode ?? 'standard',
        difficulty: game.difficulty ?? profile.difficulty ?? 'standard',
        initialMarketSentiment: game.initialMarketSentiment,
        challengeDate: game.challengeDate ?? profile.challengeDate ?? null,
        commands: game.replayLog,
        decisionTimesMs,
      }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      runId?: string;
      reason?: string;
      error?: string;
    };

    if (res.ok && json.ok && typeof json.runId === 'string' && json.runId) {
      return { ok: true, runId: json.runId };
    }

    const apiError =
      typeof json.error === 'string' && json.error.trim()
        ? json.error.trim()
        : undefined;

    if (res.status === 503 && json.reason === 'server_not_configured') {
      console.warn('[submit-run]', { status: res.status, reason: json.reason });
      return {
        ok: false,
        reason: 'not_configured',
        message: apiError,
      };
    }

    console.error('[submit-run]', {
      status: res.status,
      reason: json.reason,
      error: apiError,
    });

    if (json.reason === 'missing_seed_token') {
      return {
        ok: false,
        reason: 'missing_seed_token',
        message: apiError,
      };
    }

    const fallbackMsg = `Xác thực ván chơi trên server thất bại (HTTP ${res.status}${json.reason ? `: ${json.reason}` : ''}). Ván chơi chưa được ghi lên Bảng xếp hạng.`;
    const message = apiError
      ? json.reason
        ? `${apiError} (${json.reason})`
        : apiError
      : fallbackMsg;

    return {
      ok: false,
      reason: 'error',
      message,
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Không thể kết nối /api/submit-run để xác minh ván chơi.',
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
