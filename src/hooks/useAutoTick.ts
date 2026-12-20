import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { GameState } from '../engine/types';

export const QUARTER_DURATION_MS_1X = 20_000;
export const QUARTER_DURATION_MS_2X = 10_000;
export const TICK_INTERVAL_MS = 250;
export const MAX_TICK_DELTA_MS = 500;

export type AutoTickSpeed = 'pause' | 1 | 2;
export type AutoTickPauseReason = 'actions_incomplete' | null;

export interface AutoTickState {
  progress: number;
  speed: AutoTickSpeed;
  pauseReason: AutoTickPauseReason;
  isRunning: boolean;
}

export interface UseAutoTickOptions {
  isMultiplayer: boolean;
  isInGame: boolean;
  phase: GameState['phase'];
  modals: Readonly<Record<string, boolean>>;
  isEventModalOpen: boolean;
  selectedActionsCount: number;
  quarter: number;
  sessionKey: string | number;
  onQuarterComplete: () => void;
}

export interface UseAutoTickResult extends AutoTickState {
  setSpeed: (speed: AutoTickSpeed) => void;
  reset: () => void;
}

export interface AutoTickController {
  getState: () => AutoTickState;
  subscribe: (listener: () => void) => () => void;
  sync: (nextOptions: UseAutoTickOptions) => void;
  setSpeed: (nextSpeed: AutoTickSpeed) => void;
  reset: () => void;
  handleVisibilityChange: () => void;
  dispose: () => void;
}

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

export function createAutoTickController(
  initialOptions: UseAutoTickOptions,
  autoStart = true,
): AutoTickController {
  let opts = initialOptions;
  let speed: AutoTickSpeed = 1;
  let progress = 0;
  let pauseReason: AutoTickPauseReason = null;
  let awaitingTransition = false;
  let timerId: ReturnType<typeof setInterval> | null = null;
  let lastTickAt: number | null = null;
  let prevQuarter = initialOptions.quarter;
  let prevSessionKey = initialOptions.sessionKey;
  const listeners = new Set<() => void>();

  let snapshot: AutoTickState = {
    progress,
    speed,
    pauseReason,
    isRunning: false,
  };

  function updateSnapshot() {
    const isRunning = timerId !== null;
    if (
      snapshot.progress === progress &&
      snapshot.speed === speed &&
      snapshot.pauseReason === pauseReason &&
      snapshot.isRunning === isRunning
    ) {
      return;
    }
    snapshot = { progress, speed, pauseReason, isRunning };
    for (const listener of listeners) {
      listener();
    }
  }

  function canTick(): boolean {
    return (
      !opts.isMultiplayer &&
      opts.isInGame &&
      opts.phase === 'planning' &&
      !Object.values(opts.modals).some(Boolean) &&
      !opts.isEventModalOpen &&
      speed !== 'pause' &&
      pauseReason !== 'actions_incomplete' &&
      !awaitingTransition &&
      !isDocumentHidden()
    );
  }

  function stopTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    lastTickAt = null;
  }

  function tick() {
    if (!canTick()) {
      stopTimer();
      updateSnapshot();
      return;
    }

    const now = Date.now();
    // Cap elapsed delta so background tab throttling or clock jumps never skip ahead.
    const dt = Math.min(Math.max(0, now - (lastTickAt ?? now)), MAX_TICK_DELTA_MS);
    lastTickAt = now;

    const durationMs = speed === 2 ? QUARTER_DURATION_MS_2X : QUARTER_DURATION_MS_1X;
    const nextProgress = Math.min(100, progress + (dt / durationMs) * 100);

    if (nextProgress >= 100) {
      if (opts.selectedActionsCount === 2) {
        progress = 0;
        pauseReason = null;
        awaitingTransition = true;
        stopTimer();
        updateSnapshot();
        try {
          opts.onQuarterComplete();
        } catch (err) {
          awaitingTransition = false;
          speed = 'pause';
          updateSnapshot();
          throw err;
        }
        return;
      }
      progress = 100;
      pauseReason = 'actions_incomplete';
      stopTimer();
      updateSnapshot();
      return;
    }

    progress = nextProgress;
    updateSnapshot();
  }

  function reconcileTimer() {
    if (canTick()) {
      if (timerId === null) {
        lastTickAt = Date.now();
        timerId = setInterval(tick, TICK_INTERVAL_MS);
      }
    } else {
      stopTimer();
    }
  }

  function sync(nextOptions: UseAutoTickOptions) {
    opts = nextOptions;
    const isTurnReset =
      nextOptions.isMultiplayer ||
      nextOptions.quarter !== prevQuarter ||
      nextOptions.sessionKey !== prevSessionKey;
    if (isTurnReset) {
      progress = 0;
      pauseReason = null;
      awaitingTransition = false;
      prevQuarter = nextOptions.quarter;
      prevSessionKey = nextOptions.sessionKey;
    } else if (nextOptions.phase !== 'planning') {
      awaitingTransition = false;
    }
    reconcileTimer();
    updateSnapshot();
  }

  function setSpeed(nextSpeed: AutoTickSpeed) {
    speed = nextSpeed;
    reconcileTimer();
    updateSnapshot();
  }

  function reset() {
    progress = 0;
    pauseReason = null;
    awaitingTransition = false;
    if (timerId !== null) {
      lastTickAt = Date.now();
    }
    reconcileTimer();
    updateSnapshot();
  }

  function handleVisibilityChange() {
    reconcileTimer();
    updateSnapshot();
  }

  function dispose() {
    stopTimer();
    updateSnapshot();
  }

  if (autoStart) {
    reconcileTimer();
    updateSnapshot();
  }

  return {
    getState: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    sync,
    setSpeed,
    reset,
    handleVisibilityChange,
    dispose,
  };
}

export function useAutoTick(options: UseAutoTickOptions): UseAutoTickResult {
  const controllerRef = useRef<AutoTickController | null>(null);
  if (controllerRef.current === null) {
    controllerRef.current = createAutoTickController(options, false);
  }
  const controller = controllerRef.current;

  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );

  const hasModalOpen = Object.values(options.modals).some(Boolean);

  useEffect(() => {
    controller.sync(options);
  }, [
    controller,
    options.isMultiplayer,
    options.isInGame,
    options.phase,
    hasModalOpen,
    options.isEventModalOpen,
    options.selectedActionsCount,
    options.quarter,
    options.sessionKey,
    options.onQuarterComplete,
  ]);

  useEffect(() => {
    const onVisibility = () => controller.handleVisibilityChange();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      controller.dispose();
    };
  }, [controller]);

  return {
    ...state,
    setSpeed: controller.setSpeed,
    reset: controller.reset,
  };
}
