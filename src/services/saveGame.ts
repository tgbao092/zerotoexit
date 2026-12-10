import { INDUSTRIES, MAX_VALUATION } from '../engine/constants';
import { normalizeGameState } from '../engine/simulation';
import type { GameState } from '../engine/types';
import { isSupabaseConfigured, supabase } from './supabase';
import type { RunProfile } from './telemetry';

export interface SavedRunSnapshot {
  profile: RunProfile;
  game: GameState;
  decisionTimesMs: Record<number, number>;
  updatedAt: string;
  source: 'local' | 'cloud';
}

interface StoredLocalPayload {
  profile: RunProfile;
  game: GameState;
  decisionTimesMs: Record<number, number>;
  updatedAt: string;
}

export function getLocalSaveKey(userId: string | null): string {
  return `zte_saved_run_${userId ?? 'guest'}`;
}

function isValidGameState(raw: unknown): raw is GameState {
  if (!raw || typeof raw !== 'object') return false;
  const g = raw as Partial<GameState>;
  const hasValidPhase =
    g.phase === 'planning' ||
    (g.phase === 'event' &&
      Boolean(g.activeEvent && typeof g.activeEvent === 'object'));

  return (
    typeof g.quarter === 'number' &&
    Number.isFinite(g.quarter) &&
    g.quarter >= 1 &&
    hasValidPhase &&
    typeof g.cash === 'number' &&
    typeof g.revenue === 'number' &&
    typeof g.valuation === 'number' &&
    Array.isArray(g.history) &&
    Array.isArray(g.competitors)
  );
}

function isValidProfile(raw: unknown): raw is RunProfile {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Partial<RunProfile>;
  return (
    typeof p.founderName === 'string' &&
    typeof p.companyName === 'string' &&
    typeof p.industry === 'string'
  );
}

function readLocalSnapshot(userId: string | null): SavedRunSnapshot | null {
  try {
    const raw = window.localStorage.getItem(getLocalSaveKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocalPayload>;
    if (
      !parsed ||
      !isValidProfile(parsed.profile) ||
      !isValidGameState(parsed.game) ||
      typeof parsed.updatedAt !== 'string'
    ) {
      return null;
    }
    return {
      profile: parsed.profile,
      game: normalizeGameState(parsed.game),
      decisionTimesMs:
        parsed.decisionTimesMs && typeof parsed.decisionTimesMs === 'object'
          ? parsed.decisionTimesMs
          : {},
      updatedAt: parsed.updatedAt,
      source: 'local',
    };
  } catch {
    return null;
  }
}

function writeLocalSnapshot(
  userId: string | null,
  payload: StoredLocalPayload,
): void {
  try {
    window.localStorage.setItem(
      getLocalSaveKey(userId),
      JSON.stringify(payload),
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export async function saveProgress(
  userId: string | null,
  profile: RunProfile,
  game: GameState,
  decisionTimesMs: Record<number, number>,
): Promise<void> {
  if (game.phase === 'gameover') return;

  const updatedAt = new Date().toISOString();
  const localPayload: StoredLocalPayload = {
    profile,
    game,
    decisionTimesMs,
    updatedAt,
  };

  writeLocalSnapshot(userId, localPayload);

  if (!userId || !isSupabaseConfigured || !supabase) return;

  try {
    const industryName =
      INDUSTRIES[game.industry]?.name ??
      INDUSTRIES[profile.industry]?.name ??
      'SaaS / AI';

    await supabase.from('saved_runs').upsert(
      {
        user_id: userId,
        company_name: (profile.companyName.trim() || 'NovaFlow AI').slice(0, 80),
        industry: industryName.slice(0, 50),
        game_mode: game.gameMode ?? profile.gameMode ?? 'standard',
        current_quarter: Math.max(1, Math.min(1000, Math.round(game.quarter))),
        cash: Math.round(game.cash),
        valuation: Math.max(0, Math.min(MAX_VALUATION, Math.round(game.valuation))),
        game_state: {
          profile,
          game,
          decisionTimesMs,
        },
        updated_at: updatedAt,
      },
      { onConflict: 'user_id' },
    );
  } catch {
    // Silent failure on flaky network so gameplay is never interrupted
  }
}

export async function loadSavedProgress(
  userId: string | null,
): Promise<SavedRunSnapshot | null> {
  const localSnap = readLocalSnapshot(userId);

  if (!userId || !isSupabaseConfigured || !supabase) {
    return localSnap;
  }

  try {
    const { data, error } = await supabase
      .from('saved_runs')
      .select('game_state, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error || !data || !data.game_state) {
      return localSnap;
    }

    const gs = data.game_state as Partial<StoredLocalPayload>;
    if (!isValidProfile(gs.profile) || !isValidGameState(gs.game)) {
      return localSnap;
    }

    const cloudUpdatedAt =
      typeof data.updated_at === 'string'
        ? data.updated_at
        : new Date().toISOString();

    const cloudSnap: SavedRunSnapshot = {
      profile: gs.profile,
      game: normalizeGameState(gs.game),
      decisionTimesMs:
        gs.decisionTimesMs && typeof gs.decisionTimesMs === 'object'
          ? gs.decisionTimesMs
          : {},
      updatedAt: cloudUpdatedAt,
      source: 'cloud',
    };

    if (!localSnap) {
      writeLocalSnapshot(userId, {
        profile: cloudSnap.profile,
        game: cloudSnap.game,
        decisionTimesMs: cloudSnap.decisionTimesMs,
        updatedAt: cloudSnap.updatedAt,
      });
      return cloudSnap;
    }

    const cloudTs = Date.parse(cloudSnap.updatedAt) || 0;
    const localTs = Date.parse(localSnap.updatedAt) || 0;

    if (cloudTs >= localTs) {
      writeLocalSnapshot(userId, {
        profile: cloudSnap.profile,
        game: cloudSnap.game,
        decisionTimesMs: cloudSnap.decisionTimesMs,
        updatedAt: cloudSnap.updatedAt,
      });
      return cloudSnap;
    }

    return localSnap;
  } catch {
    return localSnap;
  }
}

export async function clearSavedProgress(userId: string | null): Promise<void> {
  try {
    window.localStorage.removeItem(getLocalSaveKey(userId));
  } catch {
    // Ignore storage errors
  }

  if (!userId || !isSupabaseConfigured || !supabase) return;

  try {
    await supabase.from('saved_runs').delete().eq('user_id', userId);
  } catch {
    // Silent failure on network error
  }
}
