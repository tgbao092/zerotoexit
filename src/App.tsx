import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionDeck } from './components/ActionDeck';
import { EndgameModal, type SyncStatus } from './components/EndgameModal';
import { EventModal } from './components/EventModal';
import { FinancialChart } from './components/FinancialChart';
import { HeaderBar } from './components/HeaderBar';
import { KpiGrid } from './components/KpiGrid';
import { LeaderboardView } from './components/LeaderboardView';
import { QuarterLog } from './components/QuarterLog';
import { RunSetupModal } from './components/RunSetupModal';
import { getAvailableActions } from './engine/actions';
import {
  createInitialState,
  resolveQuarterEvent,
  submitQuarterActions,
} from './engine/simulation';
import type { ActionId, GameState } from './engine/types';
import { saveCompletedRun, type RunProfile } from './services/telemetry';

export default function App() {
  const [game, setGame] = useState<GameState>(() => createInitialState());
  const [selectedActions, setSelectedActions] = useState<ActionId[]>([]);
  const [runProfile, setRunProfile] = useState<RunProfile | null>(null);
  const [showSetupModal, setShowSetupModal] = useState(true);
  const [activeView, setActiveView] = useState<'dashboard' | 'leaderboard'>(
    'dashboard',
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);

  const quarterStartRef = useRef<number>(Date.now());
  const decisionTimesRef = useRef<Record<number, number>>({});
  const hasSavedRunRef = useRef<boolean>(false);
  const runSessionIdRef = useRef<number>(1);

  const availableActions = getAvailableActions(game);

  const persistRun = useCallback(
    async (profile: RunProfile, finishedGame: GameState, sessionId: number) => {
      setSyncStatus('saving');
      setSyncError(null);
      const res = await saveCompletedRun(
        profile,
        finishedGame,
        decisionTimesRef.current,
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
      void persistRun(runProfile, game, runSessionIdRef.current);
    }
  }, [game, persistRun, runProfile]);

  const handleStartRun = (profile: RunProfile) => {
    runSessionIdRef.current += 1;
    setRunProfile(profile);
    setShowSetupModal(false);
    setGame(createInitialState());
    setSelectedActions([]);
    setActiveView('dashboard');
    setSyncStatus('idle');
    setSyncError(null);
    decisionTimesRef.current = {};
    hasSavedRunRef.current = false;
    quarterStartRef.current = Date.now();
  };

  const handleToggleAction = (id: ActionId) => {
    setSelectedActions((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSubmitQuarter = () => {
    if (selectedActions.length !== 2 || game.phase !== 'planning') return;
    const nextState = submitQuarterActions(game, [
      selectedActions[0],
      selectedActions[1],
    ]);
    setGame(nextState);
    setSelectedActions([]);
  };

  const handleSelectEventChoice = (choiceId: string) => {
    const elapsedMs = Math.max(0, Date.now() - quarterStartRef.current);
    decisionTimesRef.current[game.quarter] = elapsedMs;

    const nextState = resolveQuarterEvent(game, choiceId);
    setGame(nextState);
    if (nextState.phase === 'planning') {
      quarterStartRef.current = Date.now();
    }
  };

  const handleReset = () => {
    runSessionIdRef.current += 1;
    setGame(createInitialState());
    setSelectedActions([]);
    setSyncStatus('idle');
    setSyncError(null);
    decisionTimesRef.current = {};
    hasSavedRunRef.current = false;
    setShowSetupModal(true);
  };

  const handleRetrySync = () => {
    if (!runProfile || game.phase !== 'gameover') return;
    void persistRun(runProfile, game, runSessionIdRef.current);
  };

  const isEventModalOpen =
    !showSetupModal && game.phase === 'event' && Boolean(game.activeEvent);
  const isEndgameModalOpen =
    game.phase === 'gameover' &&
    Boolean(game.endgame) &&
    activeView === 'dashboard';
  const hasBlockingModal =
    showSetupModal || isEventModalOpen || isEndgameModalOpen;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div inert={hasBlockingModal || undefined}>
        <HeaderBar
          quarter={game.quarter}
          maxQuarters={game.maxQuarters}
          cash={game.cash}
          revenue={game.revenue}
          burnRate={game.lastQuarterBurn}
          equity={game.equity}
          companyName={runProfile?.companyName ?? 'NovaFlow AI'}
          industry={runProfile?.industry ?? 'SaaS'}
          activeView={activeView}
          onChangeView={setActiveView}
          onReset={handleReset}
        />

        <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
          {activeView === 'leaderboard' ? (
            <LeaderboardView />
          ) : (
            <>
              <KpiGrid
                cash={game.cash}
                revenue={game.revenue}
                burnRate={game.lastQuarterBurn}
                productScore={game.productScore}
                users={game.users}
                morale={game.morale}
                delta={game.lastQuarterDelta}
              />

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <FinancialChart history={game.history} />
                </div>
                <div className="lg:col-span-1">
                  <QuarterLog history={game.history} />
                </div>
              </div>

              <ActionDeck
                quarter={game.quarter}
                actions={availableActions}
                selectedActions={selectedActions}
                disabled={game.phase !== 'planning' || showSetupModal}
                onToggleAction={handleToggleAction}
                onSubmitQuarter={handleSubmitQuarter}
              />
            </>
          )}
        </main>
      </div>

      {showSetupModal && (
        <RunSetupModal initialProfile={runProfile} onStart={handleStartRun} />
      )}

      {isEventModalOpen && game.activeEvent && (
        <EventModal
          quarter={game.quarter}
          event={game.activeEvent}
          onSelectChoice={handleSelectEventChoice}
        />
      )}

      {isEndgameModalOpen && game.endgame && (
        <EndgameModal
          report={game.endgame}
          equity={game.equity}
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
