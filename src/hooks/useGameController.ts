import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import type { SyncStatus } from '../components/EndgameModal';
import type { ActiveView } from '../components/HeaderBar';
import type { MobileSection } from '../components/MobileBottomNav';
import { getAvailableActions } from '../engine/actions';
import { INDUSTRIES } from '../engine/constants';
import { getDailyChallengeConfig } from '../engine/daily';
import {
  acquireCompetitor,
  computeMarketSentiment,
  createInitialState,
  executeActiveIpo,
  fireDepartmentStaff,
  fireExecutive,
  getMoraleWarningState,
  getRunwayWarningState,
  hireDepartmentStaff,
  hireExecutive,
  isEligibleForIpo,
  resolveQuarterEvent,
  retainExecutive,
  submitQuarterActions,
} from '../engine/simulation';
import type {
  ActionId,
  DepartmentId,
  GameState,
  IpoOfferingOptions,
  IpoStrategy,
  MarketNewsSnapshot,
  MarketSentimentId,
  TermSheetType,
} from '../engine/types';
import {
  getCurrentAuthUser,
  signOut,
  subscribeAuthState,
  type AuthUser,
} from '../services/auth';
import { getOrCreatePlayerId } from '../services/multiplayer';
import { FALLBACK_MARKET_NEWS } from '../services/news';
import {
  clearSavedProgress,
  loadSavedProgress,
  saveProgress,
  type SavedRunSnapshot,
} from '../services/saveGame';
import {
  recordPlaytestSummary,
  type PlaytestRunSummary,
} from '../services/playtestLog';
import {
  requestServerRunSeed,
  saveCompletedRun,
  type RunProfile,
} from '../services/telemetry';
import {
  applyTheme,
  getStoredTheme,
  persistTheme,
  resolveInitialTheme,
  type ThemeMode,
} from '../services/theme';
import {
  useMultiplayerSession,
  type StartFreshGameOptions,
} from './useMultiplayerSession';

export type ScreenMode = 'hub' | 'game';
export type ModalKey =
  | 'setup'
  | 'auth'
  | 'multiplayer'
  | 'ipo'
  | 'fundraising'
  | 'guide';

const GUIDE_SEEN_KEY = 'zero_to_exit_seen_guide';
const RUNWAY_ONBOARDING_SEEN_KEY = 'zero_to_exit_seen_runway_onboarding';

function readStoredFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

interface ControllerState {
  screenMode: ScreenMode;
  game: GameState;
  selectedActions: ActionId[];
  runProfile: RunProfile | null;
  selectedTermSheet: TermSheetType;
  activeView: ActiveView;
  mobileSection: MobileSection;
  syncStatus: SyncStatus;
  syncError: string | null;
  savedRun: SavedRunSnapshot | null;
  loadingSavedRun: boolean;
  runSessionId: number;
  modals: Record<ModalKey, boolean>;
}

type ControllerAction =
  | { type: 'SET_SCREEN_MODE'; screenMode: ScreenMode }
  | { type: 'SET_GAME'; game: GameState }
  | { type: 'UPDATE_GAME'; updater: (prev: GameState) => GameState }
  | {
      type: 'SET_SELECTED_ACTIONS';
      updater: (prev: ActionId[]) => ActionId[];
    }
  | { type: 'SET_RUN_PROFILE'; profile: RunProfile | null }
  | { type: 'SET_TERM_SHEET'; termSheet: TermSheetType }
  | { type: 'SET_ACTIVE_VIEW'; view: ActiveView }
  | { type: 'SET_MOBILE_SECTION'; section: MobileSection }
  | { type: 'SET_MODAL'; modal: ModalKey; open: boolean }
  | { type: 'CLOSE_SETUP_AND_MP_MODALS' }
  | { type: 'SET_SYNC_STATUS'; status: SyncStatus; error?: string | null }
  | { type: 'SET_SAVED_RUN'; savedRun: SavedRunSnapshot | null }
  | { type: 'SET_LOADING_SAVED_RUN'; loading: boolean }
  | {
      type: 'START_FRESH_GAME';
      profile: RunProfile;
      game: GameState;
    }
  | {
      type: 'RESUME_SAVED_RUN';
      profile: RunProfile;
      game: GameState;
    };

function createInitialControllerState(): ControllerState {
  let showGuide = false;
  try {
    showGuide = window.localStorage.getItem(GUIDE_SEEN_KEY) !== '1';
  } catch {
    showGuide = false;
  }

  return {
    screenMode: 'hub',
    game: createInitialState('saas_ai'),
    selectedActions: [],
    runProfile: null,
    selectedTermSheet: 'clean_standard',
    activeView: 'dashboard',
    mobileSection: 'overview',
    syncStatus: 'idle',
    syncError: null,
    savedRun: null,
    loadingSavedRun: true,
    runSessionId: 1,
    modals: {
      setup: false,
      auth: false,
      multiplayer: false,
      ipo: false,
      fundraising: false,
      guide: showGuide,
    },
  };
}

function gameControllerReducer(
  state: ControllerState,
  action: ControllerAction,
): ControllerState {
  switch (action.type) {
    case 'SET_SCREEN_MODE':
      return { ...state, screenMode: action.screenMode };
    case 'SET_GAME':
      return { ...state, game: action.game };
    case 'UPDATE_GAME':
      return { ...state, game: action.updater(state.game) };
    case 'SET_SELECTED_ACTIONS':
      return {
        ...state,
        selectedActions: action.updater(state.selectedActions),
      };
    case 'SET_RUN_PROFILE':
      return { ...state, runProfile: action.profile };
    case 'SET_TERM_SHEET':
      return { ...state, selectedTermSheet: action.termSheet };
    case 'SET_ACTIVE_VIEW':
      return { ...state, activeView: action.view };
    case 'SET_MOBILE_SECTION':
      return { ...state, mobileSection: action.section };
    case 'SET_MODAL':
      return {
        ...state,
        modals: { ...state.modals, [action.modal]: action.open },
      };
    case 'CLOSE_SETUP_AND_MP_MODALS':
      return {
        ...state,
        modals: { ...state.modals, setup: false, multiplayer: false },
      };
    case 'SET_SYNC_STATUS':
      return {
        ...state,
        syncStatus: action.status,
        syncError: action.error !== undefined ? action.error : state.syncError,
      };
    case 'SET_SAVED_RUN':
      return { ...state, savedRun: action.savedRun };
    case 'SET_LOADING_SAVED_RUN':
      return { ...state, loadingSavedRun: action.loading };
    case 'START_FRESH_GAME':
      return {
        ...state,
        runSessionId: state.runSessionId + 1,
        runProfile: action.profile,
        game: action.game,
        selectedActions: [],
        selectedTermSheet: 'clean_standard',
        screenMode: 'game',
        activeView: 'dashboard',
        mobileSection: 'overview',
        syncStatus: 'idle',
        syncError: null,
        modals: {
          ...state.modals,
          setup: false,
          ipo: false,
          fundraising: false,
        },
      };
    case 'RESUME_SAVED_RUN':
      return {
        ...state,
        runSessionId: state.runSessionId + 1,
        runProfile: action.profile,
        game: action.game,
        selectedActions: [],
        selectedTermSheet: 'clean_standard',
        screenMode: 'game',
        activeView: 'dashboard',
        mobileSection: 'overview',
        modals: {
          ...state.modals,
          setup: false,
          fundraising: false,
        },
      };
  }
}

/**
 * Centralizes game run state, modals, persistence, telemetry, theme, and multiplayer coordination.
 */
export function useGameController() {
  const [state, dispatch] = useReducer(
    gameControllerReducer,
    undefined,
    createInitialControllerState,
  );
  const [theme, setTheme] = useState<ThemeMode>(() => resolveInitialTheme());
  const [runwayOnboardingDismissed, setRunwayOnboardingDismissed] = useState(
    () => readStoredFlag(RUNWAY_ONBOARDING_SEEN_KEY),
  );
  const [isStartingRun, setIsStartingRun] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [guestPlayerId, setGuestPlayerId] = useState<string>(() =>
    getOrCreatePlayerId(null),
  );
  const [playtestSummary, setPlaytestSummary] =
    useState<PlaytestRunSummary | null>(null);
  const [liveSentiment, setLiveSentiment] = useState<MarketSentimentId>(() =>
    computeMarketSentiment(FALLBACK_MARKET_NEWS),
  );
  const [liveNewsSnapshot, setLiveNewsSnapshot] =
    useState<MarketNewsSnapshot>(() => ({
      sentiment: computeMarketSentiment(FALLBACK_MARKET_NEWS),
      headline: FALLBACK_MARKET_NEWS[0].title,
      source: FALLBACK_MARKET_NEWS[0].source,
      tag: FALLBACK_MARKET_NEWS[0].tag,
      capturedAt: FALLBACK_MARKET_NEWS[0].publishedAt,
    }));

  const quarterStartRef = useRef<number>(Date.now());
  const decisionTimesRef = useRef<Record<number, number>>({});
  const hasSavedRunRef = useRef<boolean>(false);
  const runSessionIdRef = useRef<number>(1);
  const seedStartErrorRef = useRef<string | null>(null);
  const isStartingRunRef = useRef<boolean>(false);
  const liveSentimentRef = useRef<MarketSentimentId>(liveSentiment);
  const liveNewsSnapshotRef = useRef<MarketNewsSnapshot>(liveNewsSnapshot);

  useEffect(() => {
    liveSentimentRef.current = liveSentiment;
  }, [liveSentiment]);

  useEffect(() => {
    liveNewsSnapshotRef.current = liveNewsSnapshot;
  }, [liveNewsSnapshot]);

  const localPlayerId = useMemo(
    () => authUser?.id ?? guestPlayerId,
    [authUser?.id, guestPlayerId],
  );

  const handleSyncGuestPlayerId = useCallback((playerId: string) => {
    if (playerId.startsWith('guest_')) {
      setGuestPlayerId(playerId);
    }
  }, []);

  const startFreshGame = useCallback(
    (profile: RunProfile, options?: StartFreshGameOptions) => {
      runSessionIdRef.current += 1;
      const resolvedSentiment =
        options?.marketSentiment !== undefined
          ? options.marketSentiment
          : liveSentimentRef.current;
      const resolvedSnapshot =
        resolvedSentiment === null
          ? null
          : options?.marketSentiment !== undefined
            ? { ...liveNewsSnapshotRef.current, sentiment: resolvedSentiment }
            : liveNewsSnapshotRef.current;

      const freshGame = createInitialState(
        profile.industry,
        profile.gameMode ?? 'standard',
        {
          seed: options?.seed,
          seedToken: options?.seedToken ?? null,
          marketSentiment: resolvedSentiment,
          newsSnapshot: resolvedSnapshot,
          challengeDate: options?.challengeDate ?? profile.challengeDate ?? null,
          difficulty: profile.difficulty ?? 'standard',
        },
      );

      decisionTimesRef.current = {};
      hasSavedRunRef.current = false;
      quarterStartRef.current = Date.now();
      setPlaytestSummary(null);
      dispatch({ type: 'START_FRESH_GAME', profile, game: freshGame });
    },
    [],
  );

  const setRunProfile = useCallback((profile: RunProfile) => {
    dispatch({ type: 'SET_RUN_PROFILE', profile });
  }, []);

  const closeSetupAndMpModals = useCallback(() => {
    dispatch({ type: 'CLOSE_SETUP_AND_MP_MODALS' });
  }, []);

  const setShowMultiplayerModal = useCallback((open: boolean) => {
    dispatch({ type: 'SET_MODAL', modal: 'multiplayer', open });
  }, []);

  const updateGame = useCallback((updater: (prev: GameState) => GameState) => {
    dispatch({ type: 'UPDATE_GAME', updater });
  }, []);

  const mp = useMultiplayerSession({
    localPlayerId,
    playerCash: state.game.cash,
    runProfile: state.runProfile,
    startFreshGame,
    setRunProfile,
    onSyncGuestPlayerId: handleSyncGuestPlayerId,
    closeSetupAndMpModals,
    setShowMultiplayerModal,
    updateGame,
  });

  useEffect(() => {
    let mounted = true;
    let hasAuthEvent = false;
    void getCurrentAuthUser().then((user) => {
      if (mounted && !hasAuthEvent) setAuthUser(user);
    });
    const unsubscribe = subscribeAuthState((user) => {
      hasAuthEvent = true;
      setAuthUser(user);
      if (!user) {
        dispatch({
          type: 'SET_ACTIVE_VIEW',
          view: state.activeView === 'history' ? 'dashboard' : state.activeView,
        });
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [state.activeView]);

  useEffect(() => {
    if (state.screenMode !== 'hub') return;
    let mounted = true;
    dispatch({ type: 'SET_LOADING_SAVED_RUN', loading: true });
    void loadSavedProgress(authUser?.id ?? null).then((snap) => {
      if (!mounted) return;
      dispatch({ type: 'SET_SAVED_RUN', savedRun: snap });
      dispatch({ type: 'SET_LOADING_SAVED_RUN', loading: false });
    });
    return () => {
      mounted = false;
    };
  }, [authUser?.id, state.screenMode]);

  useEffect(() => {
    if (state.screenMode !== 'hub') return;
    dispatch({
      type: 'UPDATE_GAME',
      updater: (prev) =>
        prev.marketSentiment === liveSentiment
          ? prev
          : {
              ...prev,
              marketSentiment: liveSentiment,
              initialMarketSentiment: liveSentiment,
              newsSnapshot: liveNewsSnapshotRef.current,
            },
    });
  }, [liveSentiment, state.screenMode]);

  useEffect(() => {
    if (
      state.screenMode !== 'game' ||
      !state.runProfile ||
      state.modals.setup ||
      mp.mpRoom ||
      state.game.challengeDate ||
      state.game.phase === 'gameover'
    ) {
      return;
    }
    void saveProgress(
      authUser?.id ?? null,
      state.runProfile,
      state.game,
      decisionTimesRef.current,
    );
  }, [
    authUser?.id,
    mp.mpRoom,
    state.game,
    state.modals.setup,
    state.runProfile,
    state.screenMode,
  ]);

  const persistRun = useCallback(
    async (
      profile: RunProfile,
      finishedGame: GameState,
      sessionId: number,
      userId: string | null,
    ) => {
      dispatch({ type: 'SET_SYNC_STATUS', status: 'saving', error: null });
      const res = await saveCompletedRun(
        profile,
        finishedGame,
        decisionTimesRef.current,
        userId,
      );
      if (runSessionIdRef.current !== sessionId) return;

      if (res.ok) {
        dispatch({ type: 'SET_SYNC_STATUS', status: 'saved' });
      } else if (res.reason === 'not_configured') {
        dispatch({ type: 'SET_SYNC_STATUS', status: 'not_configured' });
      } else if (res.reason === 'missing_seed_token') {
        dispatch({
          type: 'SET_SYNC_STATUS',
          status: 'unsigned',
          error: seedStartErrorRef.current,
        });
      } else {
        const baseMsg = res.message ?? 'Không thể lưu dữ liệu.';
        const detailedMsg =
          !finishedGame.seedToken &&
          !finishedGame.challengeDate &&
          seedStartErrorRef.current
            ? `${baseMsg} — Nguyên nhân lúc bắt đầu ván: ${seedStartErrorRef.current}`
            : baseMsg;
        dispatch({
          type: 'SET_SYNC_STATUS',
          status: 'error',
          error: detailedMsg,
        });
      }
    },
    [],
  );

  useEffect(() => {
    if (
      state.game.phase === 'gameover' &&
      state.game.endgame &&
      state.runProfile &&
      !hasSavedRunRef.current
    ) {
      hasSavedRunRef.current = true;
      const summary = recordPlaytestSummary(
        state.game,
        decisionTimesRef.current,
      );
      setPlaytestSummary(summary);
      if (!state.game.challengeDate) {
        dispatch({ type: 'SET_SAVED_RUN', savedRun: null });
        void clearSavedProgress(authUser?.id ?? null);
      }
      if (mp.mpRoom) return;
      void persistRun(
        state.runProfile,
        state.game,
        runSessionIdRef.current,
        authUser?.id ?? null,
      );
    }
  }, [authUser?.id, mp.mpRoom, persistRun, state.game, state.runProfile]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (getStoredTheme() === null) {
        setTheme(e.matches ? 'dark' : 'light');
      }
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  const commitGameTransition = useCallback(
    (nextState: GameState) => {
      dispatch({ type: 'SET_GAME', game: nextState });
      if (nextState.phase === 'planning') {
        const availableIds = new Set(
          getAvailableActions(nextState)
            .filter((a) => a.available)
            .map((a) => a.definition.id),
        );
        dispatch({
          type: 'SET_SELECTED_ACTIONS',
          updater: (prev) => {
            const next = prev.filter((id) => availableIds.has(id));
            return next.length === prev.length ? prev : next;
          },
        });
      }
      mp.syncProgressIfPlaying(nextState);
    },
    [mp],
  );

  const handleStartNewRun = useCallback(
    async (profile: RunProfile) => {
      if (isStartingRunRef.current) return;
      isStartingRunRef.current = true;
      setIsStartingRun(true);
      try {
        const seedRes = await requestServerRunSeed();
        if (seedRes.ok) {
          seedStartErrorRef.current = null;
          startFreshGame(profile, {
            seed: seedRes.seed,
            seedToken: seedRes.seedToken,
          });
          return;
        }
        seedStartErrorRef.current =
          seedRes.message ??
          (seedRes.reason === 'not_configured'
            ? 'Server chưa cấu hình RUN_SEED_SECRET / Supabase Service Role.'
            : 'Không thể xin seedToken từ /api/start-run.');
        startFreshGame(profile);
      } finally {
        isStartingRunRef.current = false;
        setIsStartingRun(false);
      }
    },
    [startFreshGame],
  );

  const handleStartDailyChallenge = useCallback(() => {
    seedStartErrorRef.current = null;
    const daily = getDailyChallengeConfig();
    const dailyProfile: RunProfile = {
      founderName: authUser?.displayName || 'Founder',
      companyName: `Daily ${daily.challengeDate}`,
      industry: daily.industry,
      gameMode: 'standard',
      challengeDate: daily.challengeDate,
    };
    startFreshGame(dailyProfile, {
      seed: daily.seed,
      marketSentiment: daily.marketSentiment,
      challengeDate: daily.challengeDate,
    });
  }, [authUser?.displayName, startFreshGame]);

  const handleResumeSavedRun = useCallback(() => {
    if (!state.savedRun) return;
    runSessionIdRef.current += 1;
    seedStartErrorRef.current = null;
    decisionTimesRef.current = { ...state.savedRun.decisionTimesMs };
    hasSavedRunRef.current = false;
    quarterStartRef.current = Date.now();
    setPlaytestSummary(null);
    dispatch({
      type: 'RESUME_SAVED_RUN',
      profile: state.savedRun.profile,
      game: {
        ...state.savedRun.game,
        marketSentiment:
          state.savedRun.game.marketSentiment ??
          state.savedRun.game.initialMarketSentiment ??
          null,
      },
    });
  }, [state.savedRun]);

  const handleDiscardSavedRun = useCallback(() => {
    if (state.savedRun && state.savedRun.game.phase !== 'gameover') {
      recordPlaytestSummary(
        state.savedRun.game,
        state.savedRun.decisionTimesMs,
        'abandoned',
      );
    }
    dispatch({ type: 'SET_SAVED_RUN', savedRun: null });
    void clearSavedProgress(authUser?.id ?? null);
  }, [authUser?.id, state.savedRun]);

  const handleSaveAndExitToHub = useCallback(async () => {
    if (
      state.runProfile &&
      state.game.phase !== 'gameover' &&
      !mp.mpRoom &&
      !state.game.challengeDate
    ) {
      await saveProgress(
        authUser?.id ?? null,
        state.runProfile,
        state.game,
        decisionTimesRef.current,
      );
    }
    dispatch({ type: 'SET_ACTIVE_VIEW', view: 'dashboard' });
    dispatch({ type: 'SET_SCREEN_MODE', screenMode: 'hub' });
  }, [authUser?.id, mp.mpRoom, state.game, state.runProfile]);

  const handleToggleAction = useCallback(
    (id: ActionId) => {
      const isSelected = state.selectedActions.includes(id);
      if (isSelected) {
        if (id === 'fundraise') {
          dispatch({ type: 'SET_TERM_SHEET', termSheet: 'clean_standard' });
          dispatch({ type: 'SET_MODAL', modal: 'fundraising', open: false });
        }
        dispatch({
          type: 'SET_SELECTED_ACTIONS',
          updater: (prev) => prev.filter((item) => item !== id),
        });
        return;
      }
      if (state.selectedActions.length >= 2) return;
      if (id === 'fundraise') {
        dispatch({ type: 'SET_TERM_SHEET', termSheet: 'clean_standard' });
        dispatch({ type: 'SET_MODAL', modal: 'fundraising', open: true });
      }
      dispatch({
        type: 'SET_SELECTED_ACTIONS',
        updater: (prev) =>
          prev.includes(id) || prev.length >= 2 ? prev : [...prev, id],
      });
    },
    [state.selectedActions],
  );

  const handleSubmitQuarter = useCallback(() => {
    if (state.selectedActions.length !== 2 || state.game.phase !== 'planning') {
      return;
    }
    const termSheet = state.selectedActions.includes('fundraise')
      ? state.selectedTermSheet
      : undefined;
    const nextState = submitQuarterActions(
      state.game,
      [state.selectedActions[0], state.selectedActions[1]],
      undefined,
      termSheet,
    );
    dispatch({ type: 'SET_GAME', game: nextState });
    dispatch({ type: 'SET_SELECTED_ACTIONS', updater: () => [] });
  }, [state.game, state.selectedActions, state.selectedTermSheet]);

  const handleSelectEventChoice = useCallback(
    (choiceId: string) => {
      const elapsedMs = Math.max(0, Date.now() - quarterStartRef.current);
      decisionTimesRef.current[state.game.quarter] = elapsedMs;

      const nextState = resolveQuarterEvent(state.game, choiceId);
      commitGameTransition(nextState);
      if (nextState.phase === 'planning') {
        quarterStartRef.current = Date.now();
      }
    },
    [commitGameTransition, state.game],
  );

  const handleAcquireCompetitor = useCallback(
    (competitorId: string) => {
      if (state.game.phase !== 'planning') return;
      const nextState = acquireCompetitor(state.game, competitorId);
      commitGameTransition(nextState);
    },
    [commitGameTransition, state.game],
  );

  const handleHireExecutive = useCallback(
    (executiveId: string) => {
      if (state.game.phase !== 'planning') return;
      commitGameTransition(hireExecutive(state.game, executiveId));
    },
    [commitGameTransition, state.game],
  );

  const handleRetainExecutive = useCallback(
    (executiveId: string) => {
      if (state.game.phase !== 'planning') return;
      commitGameTransition(retainExecutive(state.game, executiveId));
    },
    [commitGameTransition, state.game],
  );

  const handleFireExecutive = useCallback(
    (executiveId: string) => {
      if (state.game.phase !== 'planning') return;
      commitGameTransition(fireExecutive(state.game, executiveId));
    },
    [commitGameTransition, state.game],
  );

  const handleHireDepartment = useCallback(
    (department: DepartmentId) => {
      if (state.game.phase !== 'planning') return;
      commitGameTransition(hireDepartmentStaff(state.game, department));
    },
    [commitGameTransition, state.game],
  );

  const handleFireDepartment = useCallback(
    (department: DepartmentId) => {
      if (state.game.phase !== 'planning') return;
      commitGameTransition(fireDepartmentStaff(state.game, department));
    },
    [commitGameTransition, state.game],
  );

  const handleExecuteIpo = useCallback(
    (
      strategy: IpoStrategy,
      continueEndless: boolean,
      offering?: IpoOfferingOptions,
    ) => {
      const companyName = state.runProfile?.companyName ?? 'NovaFlow AI';
      const allowEndless =
        continueEndless &&
        !(mp.mpRoom && mp.mpRoom.status === 'playing') &&
        !state.game.challengeDate;
      const nextState = executeActiveIpo(
        state.game,
        strategy,
        allowEndless,
        companyName,
        offering,
      );
      commitGameTransition(nextState);
      dispatch({ type: 'SET_MODAL', modal: 'ipo', open: false });
      if (allowEndless && state.runProfile) {
        dispatch({
          type: 'SET_RUN_PROFILE',
          profile: { ...state.runProfile, gameMode: 'endless' },
        });
      }
    },
    [commitGameTransition, mp.mpRoom, state.game, state.runProfile],
  );

  const handleReset = useCallback(() => {
    if (
      state.screenMode === 'game' &&
      state.game.phase !== 'gameover' &&
      state.runProfile &&
      (state.game.quarter > 1 || state.game.replayLog.length > 0)
    ) {
      recordPlaytestSummary(
        state.game,
        decisionTimesRef.current,
        'abandoned',
      );
    }
    if (mp.mpRoom) {
      mp.handleLeaveRoom();
    }
    dispatch({ type: 'SET_MODAL', modal: 'ipo', open: false });
    dispatch({ type: 'SET_MODAL', modal: 'setup', open: true });
  }, [mp, state.game, state.runProfile, state.screenMode]);

  const handleRetrySync = useCallback(() => {
    if (!state.runProfile || state.game.phase !== 'gameover') return;
    void persistRun(
      state.runProfile,
      state.game,
      runSessionIdRef.current,
      authUser?.id ?? null,
    );
  }, [authUser?.id, persistRun, state.game, state.runProfile]);

  const handleSignOut = useCallback(() => {
    void signOut().then(() => {
      setAuthUser(null);
      if (state.activeView === 'history') {
        dispatch({ type: 'SET_ACTIVE_VIEW', view: 'dashboard' });
      }
    });
  }, [state.activeView]);

  const handleCloseGuide = useCallback(() => {
    try {
      window.localStorage.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      // Ignore storage errors in private mode
    }
    dispatch({ type: 'SET_MODAL', modal: 'guide', open: false });
  }, []);

  const handleDismissRunwayOnboarding = useCallback(() => {
    try {
      window.localStorage.setItem(RUNWAY_ONBOARDING_SEEN_KEY, '1');
    } catch {
      // Ignore storage errors in private mode
    }
    setRunwayOnboardingDismissed(true);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      persistTheme(next);
      return next;
    });
  }, []);

  const setModal = useCallback((modal: ModalKey, open: boolean) => {
    dispatch({ type: 'SET_MODAL', modal, open });
  }, []);

  const setActiveView = useCallback((view: ActiveView) => {
    dispatch({ type: 'SET_ACTIVE_VIEW', view });
  }, []);

  const setMobileSection = useCallback((section: MobileSection) => {
    dispatch({ type: 'SET_MOBILE_SECTION', section });
  }, []);

  const setSelectedTermSheet = useCallback((termSheet: TermSheetType) => {
    dispatch({ type: 'SET_TERM_SHEET', termSheet });
  }, []);

  const availableActions = getAvailableActions(state.game);
  const canIpo = isEligibleForIpo(state.game);
  const runwayWarning = getRunwayWarningState(state.game);
  const moraleWarning = getMoraleWarningState(state.game);
  const runwayMonths = runwayWarning.runwayMonths;

  const riskWarnings: string[] = [];
  if (state.game.cash <= 50_000) {
    riskWarnings.push('Tiền mặt xuống ngưỡng báo động');
  }
  if (state.game.techDebt >= 45) {
    riskWarnings.push(`Nợ kỹ thuật cao (${state.game.techDebt}/100)`);
  }

  const moodClass =
    state.screenMode === 'hub'
      ? 'terminal-mood-healthy'
      : state.game.hasIpoed
        ? 'terminal-mood-ipo'
        : state.game.cash <= 50_000 ||
            moraleWarning.status === 'critical' ||
            runwayMonths < 3
          ? 'terminal-mood-crisis'
          : runwayMonths < 6 || moraleWarning.status === 'caution'
            ? 'terminal-mood-warning'
            : 'terminal-mood-healthy';

  const industryName = INDUSTRIES[state.game.industry]?.name ?? 'SaaS / AI';

  const isEventModalOpen =
    state.screenMode === 'game' &&
    !state.modals.setup &&
    !state.modals.auth &&
    !state.modals.multiplayer &&
    !state.modals.ipo &&
    !state.modals.fundraising &&
    !state.modals.guide &&
    state.game.phase === 'event' &&
    Boolean(state.game.activeEvent);

  const isEndgameModalOpen =
    state.screenMode === 'game' &&
    !state.modals.setup &&
    !state.modals.auth &&
    !state.modals.multiplayer &&
    !state.modals.guide &&
    state.game.phase === 'gameover' &&
    Boolean(state.game.endgame) &&
    state.activeView === 'dashboard';

  const hasBlockingModal =
    state.modals.setup ||
    state.modals.auth ||
    state.modals.multiplayer ||
    mp.showMpAuctionModal ||
    state.modals.ipo ||
    state.modals.fundraising ||
    state.modals.guide ||
    isEventModalOpen ||
    isEndgameModalOpen;

  return {
    ...state,
    theme,
    authUser,
    liveSentiment,
    setLiveSentiment,
    setLiveNewsSnapshot,
    localPlayerId,
    availableActions,
    canIpo,
    runwayWarning,
    moraleWarning,
    runwayOnboardingDismissed,
    riskWarnings,
    moodClass,
    industryName,
    isEventModalOpen,
    isEndgameModalOpen,
    hasBlockingModal,
    isStartingRun,
    playtestSummary,
    mp,
    setModal,
    setActiveView,
    setMobileSection,
    setSelectedTermSheet,
    handleStartNewRun,
    handleStartDailyChallenge,
    handleResumeSavedRun,
    handleDiscardSavedRun,
    handleSaveAndExitToHub,
    handleToggleAction,
    handleSubmitQuarter,
    handleSelectEventChoice,
    handleAcquireCompetitor,
    handleHireExecutive,
    handleRetainExecutive,
    handleFireExecutive,
    handleHireDepartment,
    handleFireDepartment,
    handleExecuteIpo,
    handleReset,
    handleRetrySync,
    handleSignOut,
    handleCloseGuide,
    handleDismissRunwayOnboarding,
    handleToggleTheme,
  };
}
