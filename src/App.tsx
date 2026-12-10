import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { ActionDeck } from './components/ActionDeck';
import { AuctionModal } from './components/AuctionModal';
import { AuthModal } from './components/AuthModal';
import { EndgameModal, type SyncStatus } from './components/EndgameModal';
import { EventModal } from './components/EventModal';
import { FinancialChart } from './components/FinancialChart';
import { FundraisingModal } from './components/FundraisingModal';
import { HeaderBar, type ActiveView } from './components/HeaderBar';
import { HowToPlayModal } from './components/HowToPlayModal';
import { IpoModal } from './components/IpoModal';
import { KpiGrid } from './components/KpiGrid';
import { LeaderboardView } from './components/LeaderboardView';
import { MarketNewsTicker } from './components/MarketNewsTicker';
import { MobileBottomNav, type MobileSection } from './components/MobileBottomNav';
import { MultiplayerModal } from './components/MultiplayerModal';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { RunHistoryView } from './components/RunHistoryView';
import { RunSetupModal } from './components/RunSetupModal';
import { StartHubScreen } from './components/StartHubScreen';
import { getAvailableActions } from './engine/actions';
import { INDUSTRIES } from './engine/constants';
import { getDailyChallengeConfig } from './engine/daily';
import { getMultiplayerRoomSeed } from './engine/rng';
import {
  acquireCompetitor,
  applyMultiplayerAuctionOutcome,
  calculateRunwayMonths,
  computeMarketSentiment,
  createInitialState,
  executeActiveIpo,
  fireDepartmentStaff,
  fireExecutive,
  hireDepartmentStaff,
  hireExecutive,
  isEligibleForIpo,
  resolveQuarterEvent,
  retainExecutive,
  submitQuarterActions,
} from './engine/simulation';
import type {
  ActionId,
  DepartmentId,
  GameState,
  IpoStrategy,
  MarketNewsSnapshot,
  MarketSentimentId,
  MultiplayerAuctionState,
  MultiplayerPlayer,
  MultiplayerRoom,
  TermSheetType,
} from './engine/types';
import { FALLBACK_MARKET_NEWS } from './services/news';
import {
  getCurrentAuthUser,
  signOut,
  subscribeAuthState,
  type AuthUser,
} from './services/auth';
import {
  applyMultiplayerAuctionBid,
  broadcastRoomAuction,
  createMultiplayerAuction,
  getOrCreatePlayerId,
  leaveRoom,
  settleMultiplayerAuction,
  subscribeToRoom,
  syncPlayerProgress,
} from './services/multiplayer';
import {
  clearSavedProgress,
  loadSavedProgress,
  saveProgress,
  type SavedRunSnapshot,
} from './services/saveGame';
import { saveCompletedRun, type RunProfile } from './services/telemetry';
import {
  applyTheme,
  getStoredTheme,
  persistTheme,
  resolveInitialTheme,
  type ThemeMode,
} from './services/theme';

type ScreenMode = 'hub' | 'game';

const GUIDE_SEEN_KEY = 'zero_to_exit_seen_guide';

export default function App() {
  const [screenMode, setScreenMode] = useState<ScreenMode>('hub');
  const [theme, setTheme] = useState<ThemeMode>(() => resolveInitialTheme());
  const [game, setGame] = useState<GameState>(() => createInitialState('saas_ai'));
  const [selectedActions, setSelectedActions] = useState<ActionId[]>([]);
  const [runProfile, setRunProfile] = useState<RunProfile | null>(null);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showMultiplayerModal, setShowMultiplayerModal] = useState(false);
  const [showIpoModal, setShowIpoModal] = useState(false);
  const [showFundraisingModal, setShowFundraisingModal] = useState(false);
  const [selectedTermSheet, setSelectedTermSheet] =
    useState<TermSheetType>('clean_standard');
  const [showGuideModal, setShowGuideModal] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(GUIDE_SEEN_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [mobileSection, setMobileSection] = useState<MobileSection>('overview');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [savedRun, setSavedRun] = useState<SavedRunSnapshot | null>(null);
  const [loadingSavedRun, setLoadingSavedRun] = useState(true);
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

  const [mpRoom, setMpRoom] = useState<MultiplayerRoom | null>(null);
  const [mpPlayers, setMpPlayers] = useState<MultiplayerPlayer[]>([]);
  const [activeMpAuction, setActiveMpAuction] =
    useState<MultiplayerAuctionState | null>(null);
  const [showMpAuctionModal, setShowMpAuctionModal] = useState(false);
  const settledMpAuctionIdsRef = useRef<Set<string>>(new Set());

  const quarterStartRef = useRef<number>(Date.now());
  const decisionTimesRef = useRef<Record<number, number>>({});
  const hasSavedRunRef = useRef<boolean>(false);
  const runSessionIdRef = useRef<number>(1);
  const mpStartedRef = useRef<boolean>(false);
  const runProfileRef = useRef<RunProfile | null>(runProfile);
  const liveSentimentRef = useRef<MarketSentimentId>(liveSentiment);
  const liveNewsSnapshotRef = useRef<MarketNewsSnapshot>(liveNewsSnapshot);

  useEffect(() => {
    runProfileRef.current = runProfile;
  }, [runProfile]);

  useEffect(() => {
    liveSentimentRef.current = liveSentiment;
  }, [liveSentiment]);

  useEffect(() => {
    liveNewsSnapshotRef.current = liveNewsSnapshot;
  }, [liveNewsSnapshot]);

  const localPlayerId = useMemo(() => getOrCreatePlayerId(authUser), [authUser]);
  const availableActions = getAvailableActions(game);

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
        setActiveView((prev) => (prev === 'history' ? 'dashboard' : prev));
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // Load saved progress whenever user session or hub view becomes active
  useEffect(() => {
    if (screenMode !== 'hub') return;
    let mounted = true;
    setLoadingSavedRun(true);
    void loadSavedProgress(authUser?.id ?? null).then((snap) => {
      if (!mounted) return;
      setSavedRun(snap);
      setLoadingSavedRun(false);
    });
    return () => {
      mounted = false;
    };
  }, [authUser?.id, screenMode]);

  // Sync live news sentiment only while in hub (locked once a run starts for deterministic replay)
  useEffect(() => {
    if (screenMode !== 'hub') return;
    setGame((prev) =>
      prev.marketSentiment === liveSentiment
        ? prev
        : {
            ...prev,
            marketSentiment: liveSentiment,
            initialMarketSentiment: liveSentiment,
            newsSnapshot: liveNewsSnapshotRef.current,
          },
    );
  }, [liveSentiment, screenMode]);

  // Dual auto-save whenever active single-player game state changes (skip Daily Challenge)
  useEffect(() => {
    if (
      screenMode !== 'game' ||
      !runProfile ||
      showSetupModal ||
      mpRoom ||
      game.challengeDate
    ) {
      return;
    }
    if (game.phase === 'gameover') return;
    void saveProgress(
      authUser?.id ?? null,
      runProfile,
      game,
      decisionTimesRef.current,
    );
  }, [authUser?.id, game, mpRoom, runProfile, screenMode, showSetupModal]);

  const startFreshGame = useCallback(
    (
      profile: RunProfile,
      options?: {
        seed?: string;
        marketSentiment?: MarketSentimentId | null;
        challengeDate?: string | null;
      },
    ) => {
      runSessionIdRef.current += 1;
      setRunProfile(profile);
      setShowSetupModal(false);
      setShowIpoModal(false);
      setShowFundraisingModal(false);
      setSelectedTermSheet('clean_standard');
      setScreenMode('game');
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

      setGame(
        createInitialState(profile.industry, profile.gameMode ?? 'standard', {
          seed: options?.seed,
          marketSentiment: resolvedSentiment,
          newsSnapshot: resolvedSnapshot,
          challengeDate: options?.challengeDate ?? profile.challengeDate ?? null,
          difficulty: profile.difficulty ?? 'standard',
        }),
      );
      setSelectedActions([]);
      setActiveView('dashboard');
      setMobileSection('overview');
      setSyncStatus('idle');
      setSyncError(null);
      decisionTimesRef.current = {};
      hasSavedRunRef.current = false;
      quarterStartRef.current = Date.now();
    },
    [],
  );

  const handleStartDailyChallenge = useCallback(() => {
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

  const handleResumeSavedRun = () => {
    if (!savedRun) return;
    runSessionIdRef.current += 1;
    setRunProfile(savedRun.profile);
    setGame({
      ...savedRun.game,
      marketSentiment: savedRun.game.marketSentiment ?? liveSentiment,
    });
    decisionTimesRef.current = { ...savedRun.decisionTimesMs };
    hasSavedRunRef.current = false;
    setSelectedActions([]);
    setShowSetupModal(false);
    setShowFundraisingModal(false);
    setSelectedTermSheet('clean_standard');
    setActiveView('dashboard');
    setMobileSection('overview');
    setScreenMode('game');
    quarterStartRef.current = Date.now();
  };

  const handleDiscardSavedRun = () => {
    setSavedRun(null);
    void clearSavedProgress(authUser?.id ?? null);
  };

  const handleSaveAndExitToHub = async () => {
    if (
      runProfile &&
      game.phase !== 'gameover' &&
      !mpRoom &&
      !game.challengeDate
    ) {
      await saveProgress(
        authUser?.id ?? null,
        runProfile,
        game,
        decisionTimesRef.current,
      );
    }
    setActiveView('dashboard');
    setScreenMode('hub');
  };

  useEffect(() => {
    if (!mpRoom) return;
    const unsubscribe = subscribeToRoom(mpRoom.id, {
      onRoomUpdate: (updated) => {
        setMpRoom(updated);
        if (updated.status === 'playing' && !mpStartedRef.current) {
          mpStartedRef.current = true;
          setShowMultiplayerModal(false);
          setShowSetupModal(false);
          if (runProfileRef.current) {
            startFreshGame(runProfileRef.current, {
              seed: updated.seed || getMultiplayerRoomSeed(updated.room_code),
              marketSentiment: updated.market_sentiment ?? null,
            });
          }
        }
      },
      onRoomDeleted: () => {
        mpStartedRef.current = false;
        setMpRoom(null);
        setMpPlayers([]);
        setShowMultiplayerModal(false);
      },
      onPlayersChange: (players) => {
        setMpPlayers(players);
      },
      onAuctionUpdate: (incoming) => {
        setActiveMpAuction(incoming);
        if (incoming.status === 'open') {
          setShowMpAuctionModal(true);
        } else if (
          incoming.status === 'settled' &&
          !settledMpAuctionIdsRef.current.has(incoming.auctionId)
        ) {
          settledMpAuctionIdsRef.current.add(incoming.auctionId);
          if (incoming.leaderPlayerId === localPlayerId) {
            setGame((prev) => {
              const next = applyMultiplayerAuctionOutcome(prev, {
                role: 'winner',
                amount: incoming.currentBid,
                title: incoming.title,
                type: incoming.type,
              });
              void syncPlayerProgress(mpRoom.id, localPlayerId, next);
              return next;
            });
          } else if (
            incoming.type === 'player_takeover' &&
            incoming.targetPlayerId === localPlayerId
          ) {
            setGame((prev) => {
              const next = applyMultiplayerAuctionOutcome(prev, {
                role: 'acquired_target',
                amount: incoming.currentBid,
                title: incoming.title,
                type: incoming.type,
              });
              void syncPlayerProgress(mpRoom.id, localPlayerId, next);
              return next;
            });
          }
        }
      },
    });
    return unsubscribe;
  }, [localPlayerId, mpRoom?.id, startFreshGame]);

  const persistRun = useCallback(
    async (
      profile: RunProfile,
      finishedGame: GameState,
      sessionId: number,
      userId: string | null,
    ) => {
      setSyncStatus('saving');
      setSyncError(null);
      const res = await saveCompletedRun(
        profile,
        finishedGame,
        decisionTimesRef.current,
        userId,
      );
      if (runSessionIdRef.current !== sessionId) return;

      if (res.ok) {
        setSyncStatus('saved');
      } else if (res.reason === 'not_configured') {
        setSyncStatus('not_configured');
      } else {
        setSyncStatus('error');
        setSyncError(res.message ?? 'Không thể lưu dữ liệu.');
      }
    },
    [],
  );

  useEffect(() => {
    if (
      game.phase === 'gameover' &&
      game.endgame &&
      runProfile &&
      !hasSavedRunRef.current
    ) {
      hasSavedRunRef.current = true;
      if (!game.challengeDate) {
        setSavedRun(null);
        void clearSavedProgress(authUser?.id ?? null);
      }
      void persistRun(
        runProfile,
        game,
        runSessionIdRef.current,
        authUser?.id ?? null,
      );
    }
  }, [authUser?.id, game, persistRun, runProfile]);

  const handleRoomJoined = (
    room: MultiplayerRoom,
    players: MultiplayerPlayer[],
    profile: RunProfile,
  ) => {
    mpStartedRef.current = room.status === 'playing';
    setRunProfile(profile);
    setMpRoom(room);
    setMpPlayers(players);
  };

  const handleLeaveRoom = () => {
    const activeRoom = mpRoom;
    mpStartedRef.current = false;
    setMpRoom(null);
    setMpPlayers([]);
    setActiveMpAuction(null);
    setShowMpAuctionModal(false);
    setShowMultiplayerModal(false);
    if (activeRoom) {
      void leaveRoom(activeRoom, localPlayerId);
    }
  };

  const handleToggleAction = useCallback(
    (id: ActionId) => {
      const isSelected = selectedActions.includes(id);
      if (isSelected) {
        if (id === 'fundraise') {
          setSelectedTermSheet('clean_standard');
          setShowFundraisingModal(false);
        }
        setSelectedActions((prev) => prev.filter((item) => item !== id));
        return;
      }
      if (selectedActions.length >= 2) return;
      if (id === 'fundraise') {
        setSelectedTermSheet('clean_standard');
        setShowFundraisingModal(true);
      }
      setSelectedActions((prev) =>
        prev.includes(id) || prev.length >= 2 ? prev : [...prev, id],
      );
    },
    [selectedActions],
  );

  const handleSubmitQuarter = useCallback(() => {
    if (selectedActions.length !== 2 || game.phase !== 'planning') return;
    const termSheet = selectedActions.includes('fundraise')
      ? selectedTermSheet
      : undefined;
    const nextState = submitQuarterActions(
      game,
      [selectedActions[0], selectedActions[1]],
      undefined,
      termSheet,
    );
    setGame(nextState);
    setSelectedActions([]);
  }, [game, selectedActions, selectedTermSheet]);

  const handleSelectEventChoice = (choiceId: string) => {
    const elapsedMs = Math.max(0, Date.now() - quarterStartRef.current);
    decisionTimesRef.current[game.quarter] = elapsedMs;

    const nextState = resolveQuarterEvent(game, choiceId);
    setGame(nextState);
    if (nextState.phase === 'planning') {
      quarterStartRef.current = Date.now();
    }
    if (mpRoom && mpRoom.status === 'playing') {
      void syncPlayerProgress(mpRoom.id, localPlayerId, nextState);
    }
  };

  const handleAcquireCompetitor = (competitorId: string) => {
    if (game.phase !== 'planning') return;
    const nextState = acquireCompetitor(game, competitorId);
    setGame(nextState);
    if (nextState.competitors.every((c) => c.isAcquired)) {
      setSelectedActions((prev) =>
        prev.filter((id) => id !== 'competitive_strike'),
      );
    }
    if (mpRoom && mpRoom.status === 'playing') {
      void syncPlayerProgress(mpRoom.id, localPlayerId, nextState);
    }
  };

  const handleHireExecutive = (executiveId: string) => {
    if (game.phase !== 'planning') return;
    const nextState = hireExecutive(game, executiveId);
    setGame(nextState);
    if (mpRoom && mpRoom.status === 'playing') {
      void syncPlayerProgress(mpRoom.id, localPlayerId, nextState);
    }
  };

  const handleRetainExecutive = (executiveId: string) => {
    if (game.phase !== 'planning') return;
    const nextState = retainExecutive(game, executiveId);
    setGame(nextState);
    if (mpRoom && mpRoom.status === 'playing') {
      void syncPlayerProgress(mpRoom.id, localPlayerId, nextState);
    }
  };

  const handleFireExecutive = (executiveId: string) => {
    if (game.phase !== 'planning') return;
    const nextState = fireExecutive(game, executiveId);
    setGame(nextState);
    if (mpRoom && mpRoom.status === 'playing') {
      void syncPlayerProgress(mpRoom.id, localPlayerId, nextState);
    }
  };

  const handleHireDepartment = (department: DepartmentId) => {
    if (game.phase !== 'planning') return;
    const nextState = hireDepartmentStaff(game, department);
    setGame(nextState);
    if (mpRoom && mpRoom.status === 'playing') {
      void syncPlayerProgress(mpRoom.id, localPlayerId, nextState);
    }
  };

  const handleFireDepartment = (department: DepartmentId) => {
    if (game.phase !== 'planning') return;
    const nextState = fireDepartmentStaff(game, department);
    setGame(nextState);
    if (mpRoom && mpRoom.status === 'playing') {
      void syncPlayerProgress(mpRoom.id, localPlayerId, nextState);
    }
  };

  const handleExecuteIpo = (strategy: IpoStrategy, continueEndless: boolean) => {
    const companyName = runProfile?.companyName ?? 'NovaFlow AI';
    const allowEndless =
      continueEndless &&
      !(mpRoom && mpRoom.status === 'playing') &&
      !game.challengeDate;
    const nextState = executeActiveIpo(
      game,
      strategy,
      allowEndless,
      companyName,
    );
    setGame(nextState);
    setShowIpoModal(false);
    if (allowEndless && runProfile) {
      setRunProfile({ ...runProfile, gameMode: 'endless' });
    }
    if (mpRoom && mpRoom.status === 'playing') {
      void syncPlayerProgress(mpRoom.id, localPlayerId, nextState);
    }
  };

  const handleReset = () => {
    if (mpRoom) {
      handleLeaveRoom();
    }
    setShowIpoModal(false);
    setShowSetupModal(true);
  };

  const handleRetrySync = () => {
    if (!runProfile || game.phase !== 'gameover') return;
    void persistRun(
      runProfile,
      game,
      runSessionIdRef.current,
      authUser?.id ?? null,
    );
  };

  const handleSignOut = () => {
    void signOut().then(() => {
      setAuthUser(null);
      setActiveView((prev) => (prev === 'history' ? 'dashboard' : prev));
    });
  };

  const handleCloseGuide = useCallback(() => {
    try {
      window.localStorage.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      // Ignore storage errors in private mode
    }
    setShowGuideModal(false);
  }, []);

  const handleStartMpContractAuction = () => {
    if (!mpRoom || mpRoom.status !== 'playing') return;
    const companyName = runProfile?.companyName ?? 'Startup';
    const startBid = Math.max(30_000, Math.round(game.valuation * 0.08));
    const auction = createMultiplayerAuction({
      roomId: mpRoom.id,
      type: 'strategic_contract',
      title: 'Đấu giá Gói thầu Chiến lược Phòng',
      description: `${companyName} mở phiên đấu giá gói thầu doanh nghiệp & IP lõi cho toàn phòng.`,
      initiatorPlayerId: localPlayerId,
      initiatorName: companyName,
      targetCompanyName: 'Gói thầu Enterprise & IP',
      targetValuation: Math.round(startBid * 3),
      startingPrice: startBid,
      rewardSummary: '+120 Users, +6 SP, +12% ARPU, +0.3x Định giá',
    });
    setActiveMpAuction(auction);
    setShowMpAuctionModal(true);
    void broadcastRoomAuction(mpRoom.id, auction);
  };

  const handleOfferMpTakeover = (target: MultiplayerPlayer) => {
    if (!mpRoom || mpRoom.status !== 'playing') return;
    const companyName = runProfile?.companyName ?? 'Startup';
    const offerPrice = Math.max(80_000, Math.round(target.valuation * 1.1));
    if (game.cash < offerPrice) return;
    const auction = createMultiplayerAuction({
      roomId: mpRoom.id,
      type: 'player_takeover',
      title: `Chào mua M&A: ${target.company_name}`,
      description: `${companyName} gửi đề nghị thâu tóm ${target.company_name} với giá ${offerPrice.toLocaleString('en-US')} USD.`,
      initiatorPlayerId: localPlayerId,
      initiatorName: companyName,
      targetPlayerId: target.player_id,
      targetCompanyName: target.company_name,
      targetValuation: target.valuation,
      startingPrice: offerPrice,
      rewardSummary: 'Bên mua: +180 Users, +5 SP, +18% Val | Bên bán: M&A Exit',
    });
    setActiveMpAuction(auction);
    setShowMpAuctionModal(true);
    void broadcastRoomAuction(mpRoom.id, auction);
  };

  const handleMpAuctionBid = (amount: number) => {
    if (!mpRoom || !activeMpAuction) return;
    const companyName = runProfile?.companyName ?? 'Startup';
    const updated = applyMultiplayerAuctionBid(
      activeMpAuction,
      { playerId: localPlayerId, companyName },
      amount,
    );
    setActiveMpAuction(updated);
    void broadcastRoomAuction(mpRoom.id, updated);
  };

  const handleSettleMpAuction = (status: 'settled' | 'rejected') => {
    if (!mpRoom || !activeMpAuction) return;
    const companyName = runProfile?.companyName ?? 'Startup';
    const settled = settleMultiplayerAuction(activeMpAuction, status, {
      playerId: localPlayerId,
      companyName,
    });
    setActiveMpAuction(settled);
    void broadcastRoomAuction(mpRoom.id, settled);
    if (
      status === 'settled' &&
      !settledMpAuctionIdsRef.current.has(settled.auctionId)
    ) {
      settledMpAuctionIdsRef.current.add(settled.auctionId);
      if (settled.leaderPlayerId === localPlayerId) {
        const next = applyMultiplayerAuctionOutcome(game, {
          role: 'winner',
          amount: settled.currentBid,
          title: settled.title,
          type: settled.type,
        });
        setGame(next);
        void syncPlayerProgress(mpRoom.id, localPlayerId, next);
      }
    }
    setShowMpAuctionModal(false);
  };

  const isEventModalOpen =
    screenMode === 'game' &&
    !showSetupModal &&
    !showAuthModal &&
    !showMultiplayerModal &&
    !showIpoModal &&
    !showFundraisingModal &&
    !showGuideModal &&
    game.phase === 'event' &&
    Boolean(game.activeEvent);
  const isEndgameModalOpen =
    screenMode === 'game' &&
    !showAuthModal &&
    !showMultiplayerModal &&
    !showGuideModal &&
    game.phase === 'gameover' &&
    Boolean(game.endgame) &&
    activeView === 'dashboard';
  const hasBlockingModal =
    showSetupModal ||
    showAuthModal ||
    showMultiplayerModal ||
    showMpAuctionModal ||
    showIpoModal ||
    showFundraisingModal ||
    showGuideModal ||
    isEventModalOpen ||
    isEndgameModalOpen;

  const canIpo = isEligibleForIpo(game);

  const runwayMonths = calculateRunwayMonths(
    game.cash,
    game.revenue,
    game.lastQuarterBurn,
  );
  const riskWarnings: string[] = [];
  if (runwayMonths < 3) {
    riskWarnings.push(`Runway nguy cấp (${runwayMonths.toFixed(1)} tháng)`);
  } else if (runwayMonths < 6) {
    riskWarnings.push(`Runway thấp (${runwayMonths.toFixed(1)} tháng)`);
  }
  if (game.cash <= 50_000) {
    riskWarnings.push('Tiền mặt xuống ngưỡng báo động');
  }
  if (game.morale <= 25) {
    riskWarnings.push(`Tinh thần đội ngũ thấp (${game.morale}/100)`);
  }
  if (game.techDebt >= 45) {
    riskWarnings.push(`Nợ kỹ thuật cao (${game.techDebt}/100)`);
  }

  const moodClass =
    screenMode === 'hub'
      ? 'terminal-mood-healthy'
      : game.hasIpoed
        ? 'terminal-mood-ipo'
        : game.cash <= 50_000 || game.morale <= 25 || runwayMonths < 3
          ? 'terminal-mood-crisis'
          : runwayMonths < 6
            ? 'terminal-mood-warning'
            : 'terminal-mood-healthy';

  const industryName = INDUSTRIES[game.industry]?.name ?? 'SaaS / AI';

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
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

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      persistTheme(next);
      return next;
    });
  }, []);

  return (
    <div
      className={`min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-300 ${moodClass}`}
    >
      <div inert={hasBlockingModal || undefined}>
        {screenMode === 'hub' ? (
          <>
            <MarketNewsTicker
              onSentimentChange={setLiveSentiment}
              onNewsSnapshotChange={setLiveNewsSnapshot}
            />
            {activeView === 'leaderboard' ? (
              <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
                <button
                  type="button"
                  onClick={() => setActiveView('dashboard')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-xs transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] dark:shadow-none"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quay lại Sảnh chính</span>
                </button>
                <LeaderboardView />
              </main>
            ) : activeView === 'history' && authUser ? (
              <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
                <button
                  type="button"
                  onClick={() => setActiveView('dashboard')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-xs transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] dark:shadow-none"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quay lại Sảnh chính</span>
                </button>
                <RunHistoryView userId={authUser.id} />
              </main>
            ) : (
              <StartHubScreen
                authUser={authUser}
                savedRun={savedRun}
                loadingSavedRun={loadingSavedRun}
                theme={theme}
                onToggleTheme={handleToggleTheme}
                onResumeSavedRun={handleResumeSavedRun}
                onDiscardSavedRun={handleDiscardSavedRun}
                onStartNewGame={() => setShowSetupModal(true)}
                onStartDailyChallenge={handleStartDailyChallenge}
                onOpenMultiplayer={() => setShowMultiplayerModal(true)}
                onOpenLeaderboard={() => setActiveView('leaderboard')}
                onOpenHistory={() => setActiveView('history')}
                onOpenGuide={() => setShowGuideModal(true)}
                onSignOut={handleSignOut}
              />
            )}
          </>
        ) : (
          <>
            <HeaderBar
              quarter={game.quarter}
              maxQuarters={game.maxQuarters}
              gameMode={game.gameMode}
              difficulty={game.difficulty}
              macroCycle={game.macroCycle}
              marketSentiment={game.marketSentiment}
              newsSnapshot={game.newsSnapshot}
              hasIpoed={game.hasIpoed}
              ipoTicker={game.ipoTicker}
              canIpo={canIpo}
              cash={game.cash}
              revenue={game.revenue}
              burnRate={game.lastQuarterBurn}
              valuation={game.valuation}
              equity={game.equity}
              companyName={runProfile?.companyName ?? 'NovaFlow AI'}
              industryName={industryName}
              activeView={activeView}
              authUser={authUser}
              activeRoomCode={mpRoom?.room_code ?? null}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onChangeView={setActiveView}
              onOpenIpo={() => setShowIpoModal(true)}
              onOpenMultiplayer={() => {
                if (mpRoom && mpRoom.status !== 'lobby') {
                  setActiveView('dashboard');
                  setMobileSection('market');
                } else {
                  setShowMultiplayerModal(true);
                }
              }}
              onOpenAuth={() => setShowAuthModal(true)}
              onOpenGuide={() => setShowGuideModal(true)}
              onSaveAndExitToHub={handleSaveAndExitToHub}
              onSignOut={handleSignOut}
              onReset={handleReset}
            />

            <MarketNewsTicker
              onSentimentChange={setLiveSentiment}
              onNewsSnapshotChange={setLiveNewsSnapshot}
              lockedNewsSnapshot={game.newsSnapshot}
            />

            <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 pb-20 sm:px-6 lg:pb-6">
              {activeView === 'leaderboard' ? (
                <LeaderboardView />
              ) : activeView === 'history' && authUser ? (
                <RunHistoryView userId={authUser.id} />
              ) : (
                <>
                  {riskWarnings.length > 0 && game.phase !== 'gameover' && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                        aria-hidden="true"
                      />
                      <div>
                        <span className="font-semibold text-rose-900 dark:text-rose-100">
                          Cảnh báo rủi ro vận hành:{' '}
                        </span>
                        <span className="tabular-nums">{riskWarnings.join(' · ')}.</span>{' '}
                        <span className="text-rose-700 dark:text-rose-300">
                          Ưu tiên tối ưu chi phí, gọi vốn hoặc chăm sóc đội ngũ ngay trong quý này.
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
                    <div
                      className={`lg:col-span-3 ${
                        mobileSection === 'overview' ? 'block' : 'hidden lg:block'
                      }`}
                    >
                      <KpiGrid
                        cash={game.cash}
                        revenue={game.revenue}
                        burnRate={game.lastQuarterBurn}
                        valuation={game.valuation}
                        productScore={game.productScore}
                        users={game.users}
                        morale={game.morale}
                        delta={game.lastQuarterDelta}
                        history={game.history}
                      />
                    </div>

                    <div className="space-y-4 lg:col-span-6">
                      <div
                        className={
                          mobileSection === 'overview' ? 'block' : 'hidden lg:block'
                        }
                      >
                        <FinancialChart history={game.history} />
                      </div>

                      <div
                        className={
                          mobileSection === 'actions' ? 'block' : 'hidden lg:block'
                        }
                      >
                        <ActionDeck
                          quarter={game.quarter}
                          industry={game.industry}
                          fundingRound={game.fundingRound}
                          baseBurnRate={game.baseBurnRate}
                          actions={availableActions}
                          selectedActions={selectedActions}
                          disabled={game.phase !== 'planning' || showSetupModal}
                          keyboardEnabled={!hasBlockingModal && activeView === 'dashboard'}
                          onToggleAction={handleToggleAction}
                          onSubmitQuarter={handleSubmitQuarter}
                        />
                      </div>
                    </div>

                    <div
                      className={`lg:col-span-3 ${
                        mobileSection === 'market' ? 'block' : 'hidden lg:block'
                      }`}
                    >
                      <RightInspectorPanel
                        competitors={game.competitors}
                        departments={game.departments}
                        executives={game.executives}
                        executivePool={game.executivePool}
                        playerCash={game.cash}
                        playerRevenue={game.revenue}
                        disabled={game.phase !== 'planning' || showSetupModal}
                        onAcquire={handleAcquireCompetitor}
                        onHireDepartment={handleHireDepartment}
                        onFireDepartment={handleFireDepartment}
                        onHireExecutive={handleHireExecutive}
                        onRetainExecutive={handleRetainExecutive}
                        onFireExecutive={handleFireExecutive}
                        history={game.history}
                        room={mpRoom}
                        players={mpPlayers}
                        localPlayerId={localPlayerId}
                        activeMpAuction={activeMpAuction}
                        onStartMpContractAuction={handleStartMpContractAuction}
                        onOfferMpTakeover={handleOfferMpTakeover}
                        onOpenMpAuctionModal={() => setShowMpAuctionModal(true)}
                        onOpenMultiplayer={() => setShowMultiplayerModal(true)}
                        onLeaveRoom={handleLeaveRoom}
                      />
                    </div>
                  </div>
                </>
              )}
            </main>

            {activeView === 'dashboard' && (
              <MobileBottomNav
                activeSection={mobileSection}
                selectedActionsCount={selectedActions.length}
                hasLiveRoom={Boolean(mpRoom && mpRoom.status !== 'lobby')}
                hasIpoed={game.hasIpoed}
                ipoTicker={game.ipoTicker}
                canIpo={canIpo}
                onChangeSection={setMobileSection}
                onOpenIpo={() => setShowIpoModal(true)}
              />
            )}
          </>
        )}
      </div>

      {showGuideModal && <HowToPlayModal onClose={handleCloseGuide} />}

      {showSetupModal && (
        <RunSetupModal
          initialProfile={runProfile}
          authUser={authUser}
          isInert={showAuthModal || showMultiplayerModal}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenMultiplayer={() => setShowMultiplayerModal(true)}
          onSignOut={handleSignOut}
          onClose={() => setShowSetupModal(false)}
          onStart={startFreshGame}
        />
      )}

      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}

      {showMultiplayerModal && (
        <MultiplayerModal
          playerId={localPlayerId}
          userId={authUser?.id ?? null}
          defaultFounderName={authUser?.displayName}
          initialProfile={runProfile}
          marketSentiment={liveSentiment}
          room={mpRoom}
          players={mpPlayers}
          onRoomJoined={handleRoomJoined}
          onLeaveRoom={handleLeaveRoom}
          onClose={() => setShowMultiplayerModal(false)}
        />
      )}

      {showFundraisingModal && (
        <FundraisingModal
          game={game}
          selectedTermSheet={selectedTermSheet}
          onSelectTermSheet={(type) => {
            setSelectedTermSheet(type);
            setShowFundraisingModal(false);
          }}
          onClose={() => setShowFundraisingModal(false)}
        />
      )}

      {showIpoModal && !game.hasIpoed && (
        <IpoModal
          companyName={runProfile?.companyName ?? 'NovaFlow AI'}
          valuation={game.valuation}
          productScore={game.productScore}
          equity={game.equity}
          canIpo={canIpo}
          quarter={game.quarter}
          revenue={game.revenue}
          lastQuarterBurn={game.lastQuarterBurn}
          morale={game.morale}
          techDebt={game.techDebt}
          difficulty={game.difficulty}
          phase={game.phase}
          isMultiplayer={Boolean(mpRoom && mpRoom.status === 'playing')}
          onExecuteIpo={handleExecuteIpo}
          onClose={() => setShowIpoModal(false)}
        />
      )}

      {isEventModalOpen && game.activeEvent && (
        game.activeEvent.auction ? (
          <AuctionModal
            mode="ai"
            quarter={game.quarter}
            event={game.activeEvent}
            playerCash={game.cash}
            onSelectChoice={handleSelectEventChoice}
          />
        ) : (
          <EventModal
            quarter={game.quarter}
            event={game.activeEvent}
            onSelectChoice={handleSelectEventChoice}
          />
        )
      )}

      {showMpAuctionModal && activeMpAuction && (
        <AuctionModal
          mode="multiplayer"
          mpAuction={activeMpAuction}
          localPlayerId={localPlayerId}
          playerCash={game.cash}
          onBid={handleMpAuctionBid}
          onAcceptTakeover={() => handleSettleMpAuction('settled')}
          onRejectOrClose={() => handleSettleMpAuction('rejected')}
          onSettle={() => handleSettleMpAuction('settled')}
          onClose={() => setShowMpAuctionModal(false)}
        />
      )}

      {isEndgameModalOpen && game.endgame && (
        <EndgameModal
          report={game.endgame}
          equity={game.equity}
          difficulty={game.difficulty}
          syncStatus={syncStatus}
          syncError={syncError}
          onRetrySync={handleRetrySync}
          onOpenLeaderboard={() => setActiveView('leaderboard')}
          onRestart={handleReset}
        />
      )}
    </div>
  );
}
