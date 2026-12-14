import { Suspense, lazy } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  History,
  Landmark,
  Layers,
  Lock,
  Swords,
  Trophy,
} from 'lucide-react';
import { ActionDeck } from './components/ActionDeck';
import { EventModal } from './components/EventModal';
import { FinancialChart } from './components/FinancialChart';
import { FundraisingModal } from './components/FundraisingModal';
import { HeaderBar } from './components/HeaderBar';
import { KpiGrid } from './components/KpiGrid';
import { MarketNewsTicker } from './components/MarketNewsTicker';
import { MobileBottomNav } from './components/MobileBottomNav';
import { QuarterLog } from './components/QuarterLog';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { RunwayOnboardingBanner } from './components/RunwayOnboardingBanner';
import { StartHubScreen } from './components/StartHubScreen';
import { useGameController } from './hooks/useGameController';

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

  return (
    <div
      className={`min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-300 ${c.moodClass}`}
    >
      <div inert={c.hasBlockingModal || undefined}>
        {c.screenMode === 'hub' ? (
          <>
            <MarketNewsTicker
              onSentimentChange={c.setLiveSentiment}
              onNewsSnapshotChange={c.setLiveNewsSnapshot}
            />
            {c.activeView === 'leaderboard' ? (
              <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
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
              <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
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
          </>
        ) : (
          <div className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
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
              canIpo={c.canIpo}
              cash={game.cash}
              revenue={game.revenue}
              burnRate={game.lastQuarterBurn}
              valuation={game.valuation}
              equity={game.equity}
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
            />

            <div className="shrink-0">
              <MarketNewsTicker
                onSentimentChange={c.setLiveSentiment}
                onNewsSnapshotChange={c.setLiveNewsSnapshot}
                lockedNewsSnapshot={game.newsSnapshot}
              />
            </div>

            <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
              <aside
                aria-label="Điều hướng bảng điều khiển"
                className="hidden shrink-0 flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:flex lg:w-56 xl:w-60"
              >
                <div className="space-y-4 overflow-y-auto p-2.5">
                  <div className="space-y-1">
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Điều hành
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
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-info)] ${
                        c.activeView === 'dashboard' && c.mobileSection === 'overview'
                          ? 'sidebar-tab-active'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">Tổng quan</span>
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
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-info)] ${
                        c.activeView === 'dashboard' && c.mobileSection === 'actions'
                          ? 'sidebar-tab-active'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">Hành động</span>
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-semibold ${
                          c.selectedActions.length === 2
                            ? 'tone-positive'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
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
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-info)] ${
                        c.activeView === 'dashboard' && c.mobileSection === 'market'
                          ? 'sidebar-tab-active'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">Thị trường &amp; Nhân sự</span>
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
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-info)] ${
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
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-info)] ${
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

                <div className="space-y-2 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="uppercase tracking-wider text-[var(--text-muted)]">
                      Chu kỳ
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                      Quý {game.quarter}
                      {game.gameMode === 'endless' ? '' : `/${game.maxQuarters}`}
                    </span>
                  </div>
                  {game.hasIpoed && game.ipoTicker ? (
                    <div
                      className="tone-warning flex w-full items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono tabular-nums text-xs font-semibold"
                      title="Công ty đã niêm yết đại chúng"
                    >
                      <Landmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>IPO: ${game.ipoTicker}</span>
                    </div>
                  ) : c.canIpo ? (
                    <button
                      type="button"
                      onClick={() => c.setModal('ipo', true)}
                      className="tone-warning-interactive flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-warning)]"
                    >
                      <span
                        className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--status-warning)]"
                        aria-hidden="true"
                      />
                      <Landmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Đăng ký IPO</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => c.setModal('ipo', true)}
                      title="Xem checklist điều kiện niêm yết IPO"
                      className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                    >
                      <Lock className="h-3 w-3 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      <Landmark className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      <span>Điều kiện IPO</span>
                    </button>
                  )}
                </div>
              </aside>

              <main className="min-h-0 flex-1 px-3 py-3 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:px-5 lg:overflow-y-auto lg:px-5 lg:py-3.5 lg:pb-4">
                <div className="mx-auto max-w-[1360px] space-y-3">
                  {c.activeView === 'leaderboard' ? (
                    <Suspense fallback={viewFallback}>
                      <LeaderboardView />
                    </Suspense>
                  ) : c.activeView === 'history' && c.authUser ? (
                    <Suspense fallback={viewFallback}>
                      <RunHistoryView userId={c.authUser.id} />
                    </Suspense>
                  ) : (
                    <>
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
                        onSelectFundraise={() => c.handleToggleAction('fundraise')}
                        onSelectTeamCulture={() =>
                          c.handleToggleAction('team_culture')
                        }
                        onDismissOnboarding={c.handleDismissRunwayOnboarding}
                      />

                      {c.riskWarnings.length > 0 && game.phase !== 'gameover' && (
                        <div
                          role="status"
                          className="surface-danger flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs"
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
                        <div className="space-y-3">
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
                          <FinancialChart history={game.history} />
                          <QuarterLog history={game.history} />
                        </div>
                      )}

                      {c.mobileSection === 'actions' && (
                        <ActionDeck
                          quarter={game.quarter}
                          industry={game.industry}
                          fundingRound={game.fundingRound}
                          baseBurnRate={game.baseBurnRate}
                          actions={c.availableActions}
                          selectedActions={c.selectedActions}
                          disabled={game.phase !== 'planning' || modals.setup}
                          keyboardEnabled={
                            !c.hasBlockingModal && c.activeView === 'dashboard'
                          }
                          onToggleAction={c.handleToggleAction}
                          onSubmitQuarter={c.handleSubmitQuarter}
                        />
                      )}

                      {c.mobileSection === 'market' && (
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
                        />
                      )}
                    </>
                  )}
                </div>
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
