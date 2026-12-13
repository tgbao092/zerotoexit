import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { ActionDeck } from './components/ActionDeck';
import { AuctionModal } from './components/AuctionModal';
import { AuthModal } from './components/AuthModal';
import { EndgameModal } from './components/EndgameModal';
import { EventModal } from './components/EventModal';
import { FinancialChart } from './components/FinancialChart';
import { FundraisingModal } from './components/FundraisingModal';
import { HeaderBar } from './components/HeaderBar';
import { HowToPlayModal } from './components/HowToPlayModal';
import { IpoModal } from './components/IpoModal';
import { KpiGrid } from './components/KpiGrid';
import { LeaderboardView } from './components/LeaderboardView';
import { MarketNewsTicker } from './components/MarketNewsTicker';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MultiplayerModal } from './components/MultiplayerModal';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { RunwayOnboardingBanner } from './components/RunwayOnboardingBanner';
import { RunHistoryView } from './components/RunHistoryView';
import { RunSetupModal } from './components/RunSetupModal';
import { StartHubScreen } from './components/StartHubScreen';
import { useGameController } from './hooks/useGameController';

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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-xs transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] dark:shadow-none"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quay lại Sảnh chính</span>
                </button>
                <LeaderboardView />
              </main>
            ) : c.activeView === 'history' && c.authUser ? (
              <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
                <button
                  type="button"
                  onClick={() => c.setActiveView('dashboard')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-xs transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] dark:shadow-none"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quay lại Sảnh chính</span>
                </button>
                <RunHistoryView userId={c.authUser.id} />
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

            <MarketNewsTicker
              onSentimentChange={c.setLiveSentiment}
              onNewsSnapshotChange={c.setLiveNewsSnapshot}
              lockedNewsSnapshot={game.newsSnapshot}
            />

            <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 pb-20 sm:px-6 lg:pb-6">
              {c.activeView === 'leaderboard' ? (
                <LeaderboardView />
              ) : c.activeView === 'history' && c.authUser ? (
                <RunHistoryView userId={c.authUser.id} />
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
                        <span className="tabular-nums">
                          {c.riskWarnings.join(' · ')}.
                        </span>{' '}
                        <span className="text-rose-700 dark:text-rose-300">
                          Ưu tiên tối ưu chi phí, gọi vốn hoặc chăm sóc đội ngũ ngay trong quý này.
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
                    <div
                      className={`lg:col-span-3 ${
                        c.mobileSection === 'overview'
                          ? 'block'
                          : 'hidden lg:block'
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
                          c.mobileSection === 'overview'
                            ? 'block'
                            : 'hidden lg:block'
                        }
                      >
                        <FinancialChart history={game.history} />
                      </div>

                      <div
                        className={
                          c.mobileSection === 'actions'
                            ? 'block'
                            : 'hidden lg:block'
                        }
                      >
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
                      </div>
                    </div>

                    <div
                      className={`lg:col-span-3 ${
                        c.mobileSection === 'market'
                          ? 'block'
                          : 'hidden lg:block'
                      }`}
                    >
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
                    </div>
                  </div>
                </>
              )}
            </main>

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
          </>
        )}
      </div>

      {modals.guide && <HowToPlayModal onClose={c.handleCloseGuide} />}

      {modals.setup && (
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
      )}

      {modals.auth && <AuthModal onClose={() => c.setModal('auth', false)} />}

      {modals.multiplayer && (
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
      )}

      {c.isEventModalOpen && game.activeEvent && (
        game.activeEvent.auction ? (
          <AuctionModal
            mode="ai"
            quarter={game.quarter}
            event={game.activeEvent}
            playerCash={game.cash}
            onSelectChoice={c.handleSelectEventChoice}
          />
        ) : (
          <EventModal
            quarter={game.quarter}
            event={game.activeEvent}
            onSelectChoice={c.handleSelectEventChoice}
          />
        )
      )}

      {mp.showMpAuctionModal && mp.activeMpAuction && (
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
      )}

      {c.isEndgameModalOpen && game.endgame && (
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
      )}
    </div>
  );
}
