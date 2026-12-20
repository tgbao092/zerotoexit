import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Building2,
  History,
  Landmark,
  Layers,
  Swords,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { IPO_THRESHOLDS } from './engine/constants';
import { HARD_EXIT_THRESHOLDS } from './engine/difficulty';
import { formatCurrency, getProductSprintProfile } from './engine/simulation';
import { ActionDeck } from './components/ActionDeck';
import { EventModal } from './components/EventModal';
import { FinancialChart } from './components/FinancialChart';
import { FundraisingModal } from './components/FundraisingModal';
import { HeaderBar } from './components/HeaderBar';
import { KpiGrid } from './components/KpiGrid';
import { MarketNewsTicker } from './components/MarketNewsTicker';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  OfficeScene2D,
  shouldTriggerTierUpgrade,
  useMonotonicOfficeTier,
  type OfficeTier,
} from './components/OfficeScene2D';
import { QuarterLog } from './components/QuarterLog';
import {
  RightInspectorPanel,
  type InspectorTab,
} from './components/RightInspectorPanel';
import { RunwayOnboardingBanner } from './components/RunwayOnboardingBanner';
import { StartHubScreen } from './components/StartHubScreen';
import { useAutoTick } from './hooks/useAutoTick';
import { useGameController } from './hooks/useGameController';
import {
  isSfxMuted,
  playSfx,
  setSfxMuted as setSfxMutedPref,
} from './services/sfx';

const AuctionModal = lazy(() =>
  import('./components/AuctionModal').then((m) => ({ default: m.AuctionModal })),
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal })),
);
const EndgameModal = lazy(() =>
  import('./components/EndgameModal').then((m) => ({ default: m.EndgameModal })),
);
const HowToPlayModal = lazy(() =>
  import('./components/HowToPlayModal').then((m) => ({ default: m.HowToPlayModal })),
);
const IpoModal = lazy(() =>
  import('./components/IpoModal').then((m) => ({ default: m.IpoModal })),
);
const LeaderboardView = lazy(() =>
  import('./components/LeaderboardView').then((m) => ({ default: m.LeaderboardView })),
);
const MultiplayerModal = lazy(() =>
  import('./components/MultiplayerModal').then((m) => ({ default: m.MultiplayerModal })),
);
const RunHistoryView = lazy(() =>
  import('./components/RunHistoryView').then((m) => ({ default: m.RunHistoryView })),
);
const RunSetupModal = lazy(() =>
  import('./components/RunSetupModal').then((m) => ({ default: m.RunSetupModal })),
);

const viewFallback = (
  <div
    role="status"
    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-8 text-center text-sm text-[var(--text-primary)]"
  >
    Đang tải dữ liệu...
  </div>
);

const modalFallback = (
  <div
    role="status"
    className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
  >
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-medium text-[var(--text-primary)]">
      Đang tải...
    </div>
  </div>
);

export default function App() {
  const c = useGameController();
  const { game, modals, mp } = c;
  const isMultiplayer = Boolean(mp.mpRoom);
  const submittedTurnRef = useRef<string | null>(null);
  const currentTurnKey = `${c.runSessionId}:${game.quarter}`;
  const handleSubmitQuarterGuarded = useCallback(() => {
    if (
      c.selectedActions.length !== 2 ||
      game.phase !== 'planning' ||
      submittedTurnRef.current === currentTurnKey
    ) {
      return;
    }
    submittedTurnRef.current = currentTurnKey;
    try {
      c.handleSubmitQuarter();
      playSfx('quarter_complete');
    } catch (err) {
      submittedTurnRef.current = null;
      throw err;
    }
  }, [
    c.handleSubmitQuarter,
    c.selectedActions.length,
    currentTurnKey,
    game.phase,
  ]);
  const autoTick = useAutoTick({
    isMultiplayer,
    isInGame: c.screenMode === 'game' && c.activeView === 'dashboard',
    phase: game.phase,
    modals: {
      ...modals,
      mpAuction: Boolean(mp.showMpAuctionModal && mp.activeMpAuction),
    },
    isEventModalOpen: c.isEventModalOpen,
    selectedActionsCount: c.selectedActions.length,
    quarter: game.quarter,
    sessionKey: c.runSessionId,
    onQuarterComplete: handleSubmitQuarterGuarded,
  });
  const [overviewMode, setOverviewMode] = useState<'office' | 'analytics'>(
    'office',
  );
  const [inspectorRequest, setInspectorRequest] = useState<{
    tab: InspectorTab;
    nonce: number;
  } | null>(null);
  const officeSessionKey = `${c.runSessionId}:${mp.mpRoom?.id ?? 'solo'}`;
  const officeTier = useMonotonicOfficeTier(officeSessionKey, game);
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => isSfxMuted());
  const handleToggleSfx = useCallback(() => {
    setSfxMuted((prev) => setSfxMutedPref(!prev));
  }, []);
  const prevOfficeTierRef = useRef<{
    sessionKey: string;
    tier: OfficeTier;
  } | null>(null);
  useEffect(() => {
    if (c.screenMode !== 'game') {
      prevOfficeTierRef.current = null;
      return;
    }
    const next = { sessionKey: officeSessionKey, tier: officeTier };
    if (shouldTriggerTierUpgrade(prevOfficeTierRef.current, next)) {
      playSfx('tier_up');
    }
    prevOfficeTierRef.current = next;
  }, [c.screenMode, officeSessionKey, officeTier]);
  const openInspectorTab = (tab: InspectorTab) => {
    setInspectorRequest((prev) => ({ tab, nonce: (prev?.nonce ?? 0) + 1 }));
    c.setActiveView('dashboard');
    c.setMobileSection('market');
  };
  const ipoTarget =
    game.difficulty === 'hard'
      ? HARD_EXIT_THRESHOLDS.minValuation
      : IPO_THRESHOLDS.minValuation;
  const ipoProgressPct = Math.min(
    100,
    Math.round((game.valuation / ipoTarget) * 100),
  );

  return (
    <div
      className={`min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-300 ${c.moodClass}`}
    >
      <div inert={c.hasBlockingModal || undefined}>
        {c.screenMode === 'hub' ? (
          <div className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
            <div className="shrink-0">
              <MarketNewsTicker
                onSentimentChange={c.setLiveSentiment}
                onNewsSnapshotChange={c.setLiveNewsSnapshot}
              />
            </div>
            {c.activeView === 'leaderboard' ? (
              <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 overflow-y-auto px-4 py-6 sm:px-6">
                <button
                  type="button"
                  onClick={() => c.setActiveView('dashboard')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-info)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quay lại Sảnh chính</span>
                </button>
                <Suspense fallback={viewFallback}>
                  <LeaderboardView />
                </Suspense>
              </main>
            ) : c.activeView === 'history' && c.authUser ? (
              <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 overflow-y-auto px-4 py-6 sm:px-6">
                <button
                  type="button"
                  onClick={() => c.setActiveView('dashboard')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-info)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quay lại Sảnh chính</span>
                </button>
                <Suspense fallback={viewFallback}>
                  <RunHistoryView userId={c.authUser.id} />
                </Suspense>
              </main>
            ) : (
              <StartHubScreen
                authUser={c.authUser}
                savedRun={c.savedRun}
                loadingSavedRun={c.loadingSavedRun}
                theme={c.theme}
                onToggleTheme={c.handleToggleTheme}
                onResumeSavedRun={c.handleResumeSavedRun}
                onDiscardSavedRun={c.handleDiscardSavedRun}
                onStartNewGame={() => c.setModal('setup', true)}
                onStartDailyChallenge={c.handleStartDailyChallenge}
                onOpenMultiplayer={() => c.setModal('multiplayer', true)}
                onOpenLeaderboard={() => c.setActiveView('leaderboard')}
                onOpenHistory={() => c.setActiveView('history')}
                onOpenGuide={() => c.setModal('guide', true)}
                onSignOut={c.handleSignOut}
              />
            )}
          </div>
        ) : (
          <div className="z2e-app-bg flex min-h-screen flex-col lg:grid lg:h-screen lg:grid-cols-[224px_minmax(0,1fr)] lg:overflow-hidden">
            {/* Compact Left Navigation Rail (Desktop) */}
            <aside
              aria-label="Điều hướng bảng điều khiển"
              className="hidden shrink-0 flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 lg:flex lg:h-screen lg:overflow-hidden"
            >
              <div className="min-h-0 overflow-y-auto">
                <div className="mb-3 flex items-center gap-2 border-b border-[var(--border-subtle)] px-1.5 pb-3">
                  <div
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-[var(--accent-primary)]/45 bg-[color-mix(in_srgb,var(--accent-primary)_16%,transparent)] text-[var(--accent-cyan)]"
                    aria-hidden="true"
                  >
                    <TrendingUp className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
                      Zero to Exit
                    </div>
                    <div className="font-mono text-[10px] tracking-wider text-[var(--text-muted)]">
                      MÔ PHỎNG CHIẾN LƯỢC
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Bảng điều hành
                    </p>
                    <button
                      type="button"
                      aria-current={
                        c.activeView === 'dashboard' && c.mobileSection === 'overview'
                          ? 'page'
                          : undefined
                      }
                      onClick={() => {
                        c.setActiveView('dashboard');
                        c.setMobileSection('overview');
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                        c.activeView === 'dashboard' && c.mobileSection === 'overview'
                          ? 'sidebar-tab-active'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">Tổng quan HUD</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-current={
                        c.activeView === 'dashboard' && c.mobileSection === 'actions'
                          ? 'page'
                          : undefined
                      }
                      onClick={() => {
                        c.setActiveView('dashboard');
                        c.setMobileSection('actions');
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                        c.activeView === 'dashboard' && c.mobileSection === 'actions'
                          ? 'sidebar-tab-active'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">Thẻ hành động</span>
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-semibold ${
                          c.selectedActions.length === 2
                            ? 'tone-positive'
                            : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {c.selectedActions.length}/2
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-current={
                        c.activeView === 'dashboard' && c.mobileSection === 'market'
                          ? 'page'
                          : undefined
                      }
                      onClick={() => {
                        c.setActiveView('dashboard');
                        c.setMobileSection('market');
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                        c.activeView === 'dashboard' && c.mobileSection === 'market'
                          ? 'sidebar-tab-active'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">Thị trường &amp; C-Suite</span>
                      </span>
                      {Boolean(mp.mpRoom && mp.mpRoom.status !== 'lobby') && (
                        <span
                          className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[var(--status-info)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </div>

                  <div className="space-y-1 border-t border-[var(--border-subtle)] pt-3">
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Xếp hạng &amp; Lưu trữ
                    </p>
                    <button
                      type="button"
                      aria-current={c.activeView === 'leaderboard' ? 'page' : undefined}
                      onClick={() => c.setActiveView('leaderboard')}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                        c.activeView === 'leaderboard'
                          ? 'sidebar-tab-active'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">Bảng xếp hạng</span>
                      </span>
                    </button>

                    {c.authUser && (
                      <button
                        type="button"
                        aria-current={c.activeView === 'history' ? 'page' : undefined}
                        onClick={() => c.setActiveView('history')}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                          c.activeView === 'history'
                            ? 'sidebar-tab-active'
                            : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="inline-flex min-w-0 items-center gap-2">
                          <History className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">Lịch sử ván chơi</span>
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-2">
                  <div className="mb-1.5 flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Mục tiêu IPO
                    </span>
                    <span className="font-mono tabular-nums text-[10px] font-bold text-[var(--accent-cyan)]">
                      {formatCurrency(game.valuation)} / {formatCurrency(ipoTarget)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${ipoProgressPct}%`,
                        background:
                          'linear-gradient(90deg, var(--accent-primary), var(--accent-cyan))',
                      }}
                    />
                  </div>
                </div>

                {!game.hasIpoed && (
                  <button
                    type="button"
                    onClick={() => c.setModal('ipo', true)}
                    className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      c.canIpo
                        ? 'tone-warning-interactive'
                        : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-interactive)]'
                    }`}
                  >
                    <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{c.canIpo ? 'Đăng ký IPO ngay' : 'Điều kiện IPO'}</span>
                  </button>
                )}
              </div>
            </aside>

            {/* Right Main Workspace */}
            <div className="flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-hidden">
              <HeaderBar
                quarter={game.quarter}
                maxQuarters={game.maxQuarters}
                gameMode={game.gameMode}
                difficulty={game.difficulty}
                macroCycle={game.macroCycle}
                marketRegime={game.marketRegime}
                activeMacroShock={game.activeMacroShock}
                macroShockQuartersLeft={game.macroShockQuartersLeft}
                marketSentiment={game.marketSentiment}
                initialMarketSentiment={game.initialMarketSentiment}
                newsSnapshot={game.newsSnapshot}
                hasIpoed={game.hasIpoed}
                ipoTicker={game.ipoTicker}
                canIpo={c.canIpo}
                cash={game.cash}
                revenue={game.revenue}
                burnRate={game.lastQuarterBurn}
                valuation={game.valuation}
                equity={game.equity}
                techDebt={game.techDebt}
                fundingRounds={game.fundingRounds}
                companyName={c.runProfile?.companyName ?? 'NovaFlow AI'}
                industryName={c.industryName}
                activeView={c.activeView}
                authUser={c.authUser}
                activeRoomCode={mp.mpRoom?.room_code ?? null}
                theme={c.theme}
                onToggleTheme={c.handleToggleTheme}
                onChangeView={c.setActiveView}
                onOpenIpo={() => c.setModal('ipo', true)}
                onOpenMultiplayer={() => {
                  if (mp.mpRoom && mp.mpRoom.status !== 'lobby') {
                    c.setActiveView('dashboard');
                    c.setMobileSection('market');
                  } else {
                    c.setModal('multiplayer', true);
                  }
                }}
                onOpenAuth={() => c.setModal('auth', true)}
                onOpenGuide={() => c.setModal('guide', true)}
                onSaveAndExitToHub={c.handleSaveAndExitToHub}
                onSignOut={c.handleSignOut}
                onReset={c.handleReset}
                autoTick={
                  isMultiplayer
                    ? null
                    : {
                        progress: autoTick.progress,
                        speed: autoTick.speed,
                        pauseReason: autoTick.pauseReason,
                        onChangeSpeed: autoTick.setSpeed,
                      }
                }
              />

              <div className="shrink-0">
                <MarketNewsTicker
                  onSentimentChange={c.setLiveSentiment}
                  onNewsSnapshotChange={c.setLiveNewsSnapshot}
                  lockedNewsSnapshot={game.newsSnapshot}
                />
              </div>

              <main className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:px-4 lg:overflow-hidden lg:p-3">
                {c.activeView === 'leaderboard' ? (
                  <div className="mx-auto h-full max-w-[1360px] overflow-y-auto">
                    <Suspense fallback={viewFallback}>
                      <LeaderboardView />
                    </Suspense>
                  </div>
                ) : c.activeView === 'history' && c.authUser ? (
                  <div className="mx-auto h-full max-w-[1360px] overflow-y-auto">
                    <Suspense fallback={viewFallback}>
                      <RunHistoryView userId={c.authUser.id} />
                    </Suspense>
                  </div>
                ) : c.mobileSection === 'market' ? (
                  <div className="mx-auto h-full max-w-[1360px] space-y-2.5 overflow-y-auto">
                    <RunwayOnboardingBanner
                      runwayWarning={c.runwayWarning}
                      moraleWarning={c.moraleWarning}
                      quarter={game.quarter}
                      phase={game.phase}
                      onboardingDismissed={c.runwayOnboardingDismissed}
                      canQuickFundraise={
                        game.phase === 'planning' &&
                        !modals.setup &&
                        !c.selectedActions.includes('fundraise') &&
                        c.selectedActions.length < 2 &&
                        Boolean(
                          c.availableActions.find(
                            (a) => a.definition.id === 'fundraise' && a.available,
                          ),
                        )
                      }
                      canQuickTeamCulture={
                        game.phase === 'planning' &&
                        !modals.setup &&
                        !c.selectedActions.includes('team_culture') &&
                        c.selectedActions.length < 2 &&
                        Boolean(
                          c.availableActions.find(
                            (a) =>
                              a.definition.id === 'team_culture' && a.available,
                          ),
                        )
                      }
                      onSelectFundraise={() => {
                        c.handleToggleAction('fundraise');
                        c.setActiveView('dashboard');
                        c.setMobileSection('actions');
                      }}
                      onSelectTeamCulture={() => {
                        c.handleToggleAction('team_culture');
                        c.setActiveView('dashboard');
                        c.setMobileSection('actions');
                      }}
                      onDismissOnboarding={c.handleDismissRunwayOnboarding}
                    />

                    {c.riskWarnings.length > 0 && game.phase !== 'gameover' && (
                      <div
                        role="status"
                        className="surface-danger flex items-start gap-2.5 rounded-lg border px-3.5 py-2 text-xs"
                      >
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-danger)]"
                          aria-hidden="true"
                        />
                        <div>
                          <span className="font-semibold text-[var(--status-danger)]">
                            Cảnh báo rủi ro vận hành:{' '}
                          </span>
                          <span className="tabular-nums text-[var(--text-primary)]">
                            {c.riskWarnings.join(' · ')}.
                          </span>{' '}
                          <span className="text-[var(--text-secondary)]">
                            Ưu tiên tối ưu chi phí, gọi vốn hoặc chăm sóc đội ngũ ngay trong quý này.
                          </span>
                        </div>
                      </div>
                    )}

                    <RightInspectorPanel
                      competitors={game.competitors}
                      departments={game.departments}
                      executives={game.executives}
                      executivePool={game.executivePool}
                      playerCash={game.cash}
                      playerRevenue={game.revenue}
                      disabled={game.phase !== 'planning' || modals.setup}
                      onAcquire={c.handleAcquireCompetitor}
                      onHireDepartment={c.handleHireDepartment}
                      onFireDepartment={c.handleFireDepartment}
                      onHireExecutive={c.handleHireExecutive}
                      onRetainExecutive={c.handleRetainExecutive}
                      onFireExecutive={c.handleFireExecutive}
                      history={game.history}
                      room={mp.mpRoom}
                      players={mp.mpPlayers}
                      localPlayerId={c.localPlayerId}
                      activeMpAuction={mp.activeMpAuction}
                      onStartMpContractAuction={() =>
                        void mp.handleStartMpContractAuction()
                      }
                      onOfferMpTakeover={(target) =>
                        void mp.handleOfferMpTakeover(target)
                      }
                      onOpenMpAuctionModal={() =>
                        mp.setShowMpAuctionModal(true)
                      }
                      onOpenMultiplayer={() => c.setModal('multiplayer', true)}
                      onLeaveRoom={mp.handleLeaveRoom}
                      requestedTab={inspectorRequest?.tab}
                      requestNonce={inspectorRequest?.nonce}
                    />
                  </div>
                ) : (
                  <div className="mx-auto grid h-full min-h-0 max-w-[1440px] grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_330px]">
                    <div
                      className={`flex min-h-0 flex-col gap-2.5 ${
                        c.mobileSection === 'overview' &&
                        overviewMode === 'office'
                          ? 'lg:overflow-hidden'
                          : 'lg:overflow-y-auto lg:pr-1'
                      }`}
                    >
                      <RunwayOnboardingBanner
                        runwayWarning={c.runwayWarning}
                        moraleWarning={c.moraleWarning}
                        quarter={game.quarter}
                        phase={game.phase}
                        onboardingDismissed={c.runwayOnboardingDismissed}
                        canQuickFundraise={
                          game.phase === 'planning' &&
                          !modals.setup &&
                          !c.selectedActions.includes('fundraise') &&
                          c.selectedActions.length < 2 &&
                          Boolean(
                            c.availableActions.find(
                              (a) => a.definition.id === 'fundraise' && a.available,
                            ),
                          )
                        }
                        canQuickTeamCulture={
                          game.phase === 'planning' &&
                          !modals.setup &&
                          !c.selectedActions.includes('team_culture') &&
                          c.selectedActions.length < 2 &&
                          Boolean(
                            c.availableActions.find(
                              (a) =>
                                a.definition.id === 'team_culture' && a.available,
                            ),
                          )
                        }
                        onSelectFundraise={() => {
                          c.handleToggleAction('fundraise');
                          c.setActiveView('dashboard');
                          c.setMobileSection('actions');
                        }}
                        onSelectTeamCulture={() => {
                          c.handleToggleAction('team_culture');
                          c.setActiveView('dashboard');
                          c.setMobileSection('actions');
                        }}
                        onDismissOnboarding={c.handleDismissRunwayOnboarding}
                      />

                      {c.riskWarnings.length > 0 && game.phase !== 'gameover' && (
                        <div
                          role="status"
                          className="surface-danger flex items-start gap-2.5 rounded-lg border px-3.5 py-2 text-xs"
                        >
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-danger)]"
                            aria-hidden="true"
                          />
                          <div>
                            <span className="font-semibold text-[var(--status-danger)]">
                              Cảnh báo rủi ro vận hành:{' '}
                            </span>
                            <span className="tabular-nums text-[var(--text-primary)]">
                              {c.riskWarnings.join(' · ')}.
                            </span>{' '}
                            <span className="text-[var(--text-secondary)]">
                              Ưu tiên tối ưu chi phí, gọi vốn hoặc chăm sóc đội ngũ ngay trong quý này.
                            </span>
                          </div>
                        </div>
                      )}

                      {c.mobileSection === 'overview' && (
                        <div className="flex min-h-0 flex-1 flex-col gap-2">
                          <div className="flex shrink-0 items-center justify-between gap-2">
                            <div
                              role="group"
                              aria-label="Chế độ xem tổng quan"
                              className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
                            >
                              <button
                                type="button"
                                aria-pressed={overviewMode === 'office'}
                                onClick={() => setOverviewMode('office')}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)] ${
                                  overviewMode === 'office'
                                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs'
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Văn phòng 2D</span>
                              </button>
                              <button
                                type="button"
                                aria-pressed={overviewMode === 'analytics'}
                                onClick={() => setOverviewMode('analytics')}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)] ${
                                  overviewMode === 'analytics'
                                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs'
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Chỉ số &amp; Biểu đồ</span>
                              </button>
                            </div>
                          </div>

                          {overviewMode === 'office' ? (
                            <OfficeScene2D
                              tier={officeTier}
                              sessionKey={officeSessionKey}
                              quarter={game.quarter}
                              maxQuarters={game.maxQuarters}
                              gameMode={game.gameMode}
                              hasIpoed={game.hasIpoed}
                              ipoTicker={game.ipoTicker}
                              canIpo={c.canIpo}
                              ipoTargetValuation={ipoTarget}
                              fundingRound={game.fundingRound}
                              executives={game.executives}
                              departments={game.departments}
                              users={game.users}
                              revenue={game.revenue}
                              marketSentiment={game.marketSentiment}
                              sfxMuted={sfxMuted}
                              onToggleSfx={handleToggleSfx}
                              onOpenExecutives={() =>
                                openInspectorTab('executives')
                              }
                              onOpenMarket={() =>
                                openInspectorTab('competitors')
                              }
                              onOpenActions={() => {
                                c.setActiveView('dashboard');
                                c.setMobileSection('actions');
                              }}
                              onOpenIpoOrQuarter={() => {
                                if (!game.hasIpoed) {
                                  c.setModal('ipo', true);
                                } else {
                                  setOverviewMode('analytics');
                                }
                              }}
                            />
                          ) : (
                            <div className="space-y-2.5">
                              <KpiGrid
                                cash={game.cash}
                                revenue={game.revenue}
                                burnRate={game.lastQuarterBurn}
                                valuation={game.valuation}
                                productScore={game.productScore}
                                users={game.users}
                                morale={game.morale}
                                techDebt={game.techDebt}
                                delta={game.lastQuarterDelta}
                                history={game.history}
                              />
                              <FinancialChart history={game.history} />
                              <QuarterLog history={game.history} />
                            </div>
                          )}
                        </div>
                      )}

                      {c.mobileSection === 'actions' && (
                        <ActionDeck
                          quarter={game.quarter}
                          industry={game.industry}
                          fundingRound={game.fundingRound}
                          baseBurnRate={game.baseBurnRate}
                          isLowRunway={c.runwayWarning.isLowRunway}
                          productSprintProfile={getProductSprintProfile(game)}
                          actionStreaks={game.actionStreaks}
                          actions={c.availableActions}
                          selectedActions={c.selectedActions}
                          disabled={game.phase !== 'planning' || modals.setup}
                          keyboardEnabled={
                            !c.hasBlockingModal && c.activeView === 'dashboard'
                          }
                          onToggleAction={c.handleToggleAction}
                          onSubmitQuarter={() => {
                            if (
                              c.selectedActions.length === 2 &&
                              game.phase === 'planning' &&
                              submittedTurnRef.current !== currentTurnKey
                            ) {
                              handleSubmitQuarterGuarded();
                              autoTick.reset();
                            }
                          }}
                        />
                      )}
                    </div>

                    <div className="hidden lg:flex lg:min-h-0 lg:flex-col">
                      <RightInspectorPanel
                        competitors={game.competitors}
                        departments={game.departments}
                        executives={game.executives}
                        executivePool={game.executivePool}
                        playerCash={game.cash}
                        playerRevenue={game.revenue}
                        disabled={game.phase !== 'planning' || modals.setup}
                        onAcquire={c.handleAcquireCompetitor}
                        onHireDepartment={c.handleHireDepartment}
                        onFireDepartment={c.handleFireDepartment}
                        onHireExecutive={c.handleHireExecutive}
                        onRetainExecutive={c.handleRetainExecutive}
                        onFireExecutive={c.handleFireExecutive}
                        history={game.history}
                        room={mp.mpRoom}
                        players={mp.mpPlayers}
                        localPlayerId={c.localPlayerId}
                        activeMpAuction={mp.activeMpAuction}
                        onStartMpContractAuction={() =>
                          void mp.handleStartMpContractAuction()
                        }
                        onOfferMpTakeover={(target) =>
                          void mp.handleOfferMpTakeover(target)
                        }
                        onOpenMpAuctionModal={() =>
                          mp.setShowMpAuctionModal(true)
                        }
                        onOpenMultiplayer={() => c.setModal('multiplayer', true)}
                        onLeaveRoom={mp.handleLeaveRoom}
                        requestedTab={inspectorRequest?.tab}
                        requestNonce={inspectorRequest?.nonce}
                      />
                    </div>
                  </div>
                )}
              </main>
            </div>

            {c.activeView === 'dashboard' && (
              <MobileBottomNav
                activeSection={c.mobileSection}
                selectedActionsCount={c.selectedActions.length}
                hasLiveRoom={Boolean(mp.mpRoom && mp.mpRoom.status !== 'lobby')}
                hasIpoed={game.hasIpoed}
                ipoTicker={game.ipoTicker}
                canIpo={c.canIpo}
                onChangeSection={c.setMobileSection}
                onOpenIpo={() => c.setModal('ipo', true)}
              />
            )}
          </div>
        )}
      </div>

      {modals.guide && (
        <Suspense fallback={modalFallback}>
          <HowToPlayModal onClose={c.handleCloseGuide} />
        </Suspense>
      )}

      {modals.setup && (
        <Suspense fallback={modalFallback}>
          <RunSetupModal
            initialProfile={c.runProfile}
            authUser={c.authUser}
            isInert={modals.auth || modals.multiplayer}
            isStarting={c.isStartingRun}
            onOpenAuth={() => c.setModal('auth', true)}
            onOpenMultiplayer={() => c.setModal('multiplayer', true)}
            onSignOut={c.handleSignOut}
            onClose={() => c.setModal('setup', false)}
            onStart={(profile) => void c.handleStartNewRun(profile)}
          />
        </Suspense>
      )}

      {modals.auth && (
        <Suspense fallback={modalFallback}>
          <AuthModal onClose={() => c.setModal('auth', false)} />
        </Suspense>
      )}

      {modals.multiplayer && (
        <Suspense fallback={modalFallback}>
          <MultiplayerModal
            playerId={c.localPlayerId}
            userId={c.authUser?.id ?? null}
            defaultFounderName={c.authUser?.displayName}
            initialProfile={c.runProfile}
            marketSentiment={c.liveSentiment}
            room={mp.mpRoom}
            players={mp.mpPlayers}
            onRoomJoined={mp.handleRoomJoined}
            onLeaveRoom={mp.handleLeaveRoom}
            onClose={() => c.setModal('multiplayer', false)}
          />
        </Suspense>
      )}

      {modals.fundraising && (
        <FundraisingModal
          game={game}
          selectedTermSheet={c.selectedTermSheet}
          onSelectTermSheet={(type) => {
            c.setSelectedTermSheet(type);
            c.setModal('fundraising', false);
          }}
          onClose={() => c.setModal('fundraising', false)}
        />
      )}

      {modals.ipo && !game.hasIpoed && (
        <Suspense fallback={modalFallback}>
          <IpoModal
            companyName={c.runProfile?.companyName ?? 'NovaFlow AI'}
            valuation={game.valuation}
            productScore={game.productScore}
            equity={game.equity}
            canIpo={c.canIpo}
            quarter={game.quarter}
            revenue={game.revenue}
            lastQuarterBurn={game.lastQuarterBurn}
            morale={game.morale}
            techDebt={game.techDebt}
            difficulty={game.difficulty}
            phase={game.phase}
            isMultiplayer={Boolean(mp.mpRoom && mp.mpRoom.status === 'playing')}
            gameState={game}
            onExecuteIpo={c.handleExecuteIpo}
            onClose={() => c.setModal('ipo', false)}
          />
        </Suspense>
      )}

      {c.isEventModalOpen && game.activeEvent && (
        game.activeEvent.auction ? (
          <Suspense fallback={modalFallback}>
            <AuctionModal
              mode="ai"
              quarter={game.quarter}
              event={game.activeEvent}
              playerCash={game.cash}
              onSelectChoice={c.handleSelectEventChoice}
            />
          </Suspense>
        ) : (
          <EventModal
            quarter={game.quarter}
            event={game.activeEvent}
            onSelectChoice={c.handleSelectEventChoice}
          />
        )
      )}

      {mp.showMpAuctionModal && mp.activeMpAuction && (
        <Suspense fallback={modalFallback}>
          <AuctionModal
            mode="multiplayer"
            mpAuction={mp.activeMpAuction}
            localPlayerId={c.localPlayerId}
            playerCash={game.cash}
            onBid={(amount) => void mp.handleMpAuctionBid(amount)}
            onAcceptTakeover={() => void mp.handleSettleMpAuction('settled')}
            onRejectOrClose={() => void mp.handleSettleMpAuction('rejected')}
            onSettle={() => void mp.handleSettleMpAuction('settled')}
            onClose={() => mp.setShowMpAuctionModal(false)}
          />
        </Suspense>
      )}

      {c.isEndgameModalOpen && game.endgame && (
        <Suspense fallback={modalFallback}>
          <EndgameModal
            report={game.endgame}
            equity={game.equity}
            difficulty={game.difficulty}
            cash={game.cash}
            morale={game.morale}
            burnRate={game.lastQuarterBurn}
            fundingRounds={game.fundingRounds}
            history={game.history}
            playtestSummary={c.playtestSummary}
            syncStatus={c.syncStatus}
            syncError={c.syncError}
            onRetrySync={c.handleRetrySync}
            onOpenLeaderboard={() => c.setActiveView('leaderboard')}
            onRestart={c.handleReset}
          />
        </Suspense>
      )}
    </div>
  );
}
