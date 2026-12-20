import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_TICK_DELTA_MS,
  QUARTER_DURATION_MS_1X,
  QUARTER_DURATION_MS_2X,
  TICK_INTERVAL_MS,
  createAutoTickController,
  type UseAutoTickOptions,
} from './useAutoTick';

function makeOptions(overrides: Partial<UseAutoTickOptions> = {}): UseAutoTickOptions {
  return {
    isMultiplayer: false,
    isInGame: true,
    phase: 'planning',
    modals: {
      setup: false,
      auth: false,
      multiplayer: false,
      fundraising: false,
      ipo: false,
      guide: false,
    },
    isEventModalOpen: false,
    selectedActionsCount: 2,
    quarter: 1,
    sessionKey: 1,
    onQuarterComplete: vi.fn(),
    ...overrides,
  };
}

describe('useAutoTick controller', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('advances at exact 1x and 2x speeds and supports mid-quarter switching', () => {
    const onComplete1x = vi.fn();
    const c1 = createAutoTickController(makeOptions({ onQuarterComplete: onComplete1x }));

    vi.advanceTimersByTime(QUARTER_DURATION_MS_1X / 2);
    expect(c1.getState().progress).toBeCloseTo(50, 5);
    expect(onComplete1x).not.toHaveBeenCalled();

    vi.advanceTimersByTime(QUARTER_DURATION_MS_1X / 2);
    expect(onComplete1x).toHaveBeenCalledTimes(1);
    expect(c1.getState().progress).toBe(0);
    c1.dispose();

    const onComplete2x = vi.fn();
    const c2 = createAutoTickController(makeOptions({ onQuarterComplete: onComplete2x }));
    c2.setSpeed(2);

    vi.advanceTimersByTime(QUARTER_DURATION_MS_2X / 2);
    expect(c2.getState().progress).toBeCloseTo(50, 5);
    expect(onComplete2x).not.toHaveBeenCalled();

    vi.advanceTimersByTime(QUARTER_DURATION_MS_2X / 2);
    expect(onComplete2x).toHaveBeenCalledTimes(1);
    expect(c2.getState().progress).toBe(0);
    c2.dispose();

    const onCompleteSwitch = vi.fn();
    const c3 = createAutoTickController(makeOptions({ onQuarterComplete: onCompleteSwitch }));
    vi.advanceTimersByTime(QUARTER_DURATION_MS_1X / 2);
    expect(c3.getState().progress).toBeCloseTo(50, 5);

    c3.setSpeed(2);
    vi.advanceTimersByTime(QUARTER_DURATION_MS_2X / 2);
    expect(onCompleteSwitch).toHaveBeenCalledTimes(1);
    expect(c3.getState().progress).toBe(0);
    c3.dispose();
  });

  it('pauses manually and auto-pauses/resumes on modals, event modal, non-planning phase, and StartHub', () => {
    const base = makeOptions();
    const ctrl = createAutoTickController(base);

    vi.advanceTimersByTime(4_000);
    expect(ctrl.getState().progress).toBeCloseTo(20, 5);

    // Manual pause
    ctrl.setSpeed('pause');
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5_000);
    expect(ctrl.getState().progress).toBeCloseTo(20, 5);

    ctrl.setSpeed(1);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(2_000);
    expect(ctrl.getState().progress).toBeCloseTo(30, 5);

    // Regular modals (even with isEventModalOpen === false)
    for (const modalKey of ['fundraising', 'setup', 'guide'] as const) {
      ctrl.sync(makeOptions({ modals: { ...base.modals, [modalKey]: true }, isEventModalOpen: false }));
      expect(vi.getTimerCount()).toBe(0);
      vi.advanceTimersByTime(5_000);
      expect(ctrl.getState().progress).toBeCloseTo(30, 5);
    }

    ctrl.sync(base);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(2_000);
    expect(ctrl.getState().progress).toBeCloseTo(40, 5);

    // Event modal
    ctrl.sync(makeOptions({ isEventModalOpen: true }));
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5_000);
    expect(ctrl.getState().progress).toBeCloseTo(40, 5);

    ctrl.sync(base);
    expect(vi.getTimerCount()).toBe(1);

    // Non-planning phases
    for (const phase of ['event', 'gameover'] as const) {
      ctrl.sync(makeOptions({ phase }));
      expect(vi.getTimerCount()).toBe(0);
      vi.advanceTimersByTime(5_000);
      expect(ctrl.getState().progress).toBeCloseTo(40, 5);
    }

    // StartHub (isInGame: false)
    ctrl.sync(makeOptions({ isInGame: false }));
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5_000);
    expect(ctrl.getState().progress).toBeCloseTo(40, 5);

    // Auto-resume when returning to planning in game with no modals
    ctrl.sync(base);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(2_000);
    expect(ctrl.getState().progress).toBeCloseTo(50, 5);

    ctrl.dispose();
  });

  it('completes when 2/2 actions are selected and freezes at 100% when incomplete', () => {
    const onCompleteFull = vi.fn();
    const cFull = createAutoTickController(
      makeOptions({ selectedActionsCount: 2, onQuarterComplete: onCompleteFull }),
    );
    vi.advanceTimersByTime(QUARTER_DURATION_MS_1X);
    expect(onCompleteFull).toHaveBeenCalledTimes(1);
    expect(cFull.getState().progress).toBe(0);
    expect(cFull.getState().pauseReason).toBeNull();
    cFull.dispose();

    for (const count of [0, 1]) {
      const onComplete = vi.fn();
      const ctrl = createAutoTickController(
        makeOptions({ selectedActionsCount: count, onQuarterComplete: onComplete }),
      );
      vi.advanceTimersByTime(QUARTER_DURATION_MS_1X);
      expect(onComplete).not.toHaveBeenCalled();
      expect(ctrl.getState().progress).toBe(100);
      expect(ctrl.getState().pauseReason).toBe('actions_incomplete');
      expect(vi.getTimerCount()).toBe(0);

      // Stays frozen even after more time passes
      vi.advanceTimersByTime(QUARTER_DURATION_MS_1X);
      expect(onComplete).not.toHaveBeenCalled();
      expect(ctrl.getState().progress).toBe(100);
      expect(ctrl.getState().pauseReason).toBe('actions_incomplete');

      // Manual reset clears progress and pauseReason
      ctrl.reset();
      expect(ctrl.getState().progress).toBe(0);
      expect(ctrl.getState().pauseReason).toBeNull();
      expect(vi.getTimerCount()).toBe(1);
      ctrl.dispose();
    }
  });

  it('disables timer completely in multiplayer mode and resets when joining a room', () => {
    const onComplete = vi.fn();
    const mpCtrl = createAutoTickController(
      makeOptions({ isMultiplayer: true, onQuarterComplete: onComplete }),
    );
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(QUARTER_DURATION_MS_1X * 2);
    expect(mpCtrl.getState().progress).toBe(0);
    expect(onComplete).not.toHaveBeenCalled();
    mpCtrl.dispose();

    const soloToMp = createAutoTickController(makeOptions({ onQuarterComplete: onComplete }));
    vi.advanceTimersByTime(5_000);
    expect(soloToMp.getState().progress).toBeCloseTo(25, 5);

    soloToMp.sync(makeOptions({ isMultiplayer: true, onQuarterComplete: onComplete }));
    expect(vi.getTimerCount()).toBe(0);
    expect(soloToMp.getState().progress).toBe(0);
    expect(onComplete).not.toHaveBeenCalled();
    soloToMp.dispose();
  });

  it('resets progress and clears pauseReason when quarter or sessionKey changes', () => {
    const ctrl = createAutoTickController(makeOptions({ selectedActionsCount: 1, quarter: 2, sessionKey: 10 }));
    vi.advanceTimersByTime(QUARTER_DURATION_MS_1X);
    expect(ctrl.getState().progress).toBe(100);
    expect(ctrl.getState().pauseReason).toBe('actions_incomplete');

    // Quarter change resets progress and pauseReason
    ctrl.sync(makeOptions({ selectedActionsCount: 1, quarter: 3, sessionKey: 10 }));
    expect(ctrl.getState().progress).toBe(0);
    expect(ctrl.getState().pauseReason).toBeNull();
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(QUARTER_DURATION_MS_1X);
    expect(ctrl.getState().progress).toBe(100);
    expect(ctrl.getState().pauseReason).toBe('actions_incomplete');

    // sessionKey change resets progress and pauseReason
    ctrl.sync(makeOptions({ selectedActionsCount: 1, quarter: 3, sessionKey: 11 }));
    expect(ctrl.getState().progress).toBe(0);
    expect(ctrl.getState().pauseReason).toBeNull();
    expect(vi.getTimerCount()).toBe(1);
    ctrl.dispose();
  });

  it('caps elapsed delta when system clock jumps forward', () => {
    const ctrl = createAutoTickController(makeOptions());
    const start = Date.now();
    vi.setSystemTime(start + 60_000);
    vi.advanceTimersByTime(TICK_INTERVAL_MS);

    const expectedMax = (MAX_TICK_DELTA_MS / QUARTER_DURATION_MS_1X) * 100;
    expect(ctrl.getState().progress).toBeCloseTo(expectedMax, 5);
    expect(ctrl.getState().progress).toBeLessThan(100);
    ctrl.dispose();
  });

  it('stops timer immediately upon 100% completion until turn transitions', () => {
    const onComplete = vi.fn();
    const ctrl = createAutoTickController(
      makeOptions({ quarter: 1, selectedActionsCount: 2, onQuarterComplete: onComplete }),
    );

    vi.advanceTimersByTime(QUARTER_DURATION_MS_1X);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);

    // Extra ticks before React syncs must not re-fire onQuarterComplete
    vi.advanceTimersByTime(QUARTER_DURATION_MS_1X * 2);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);

    // Transitioning through event -> next quarter planning resumes ticking
    ctrl.sync(makeOptions({ quarter: 1, phase: 'event', selectedActionsCount: 0, onQuarterComplete: onComplete }));
    expect(vi.getTimerCount()).toBe(0);

    ctrl.sync(makeOptions({ quarter: 2, phase: 'planning', selectedActionsCount: 0, onQuarterComplete: onComplete }));
    expect(vi.getTimerCount()).toBe(1);
    ctrl.dispose();
  });

  it('pauses cleanly instead of deadlocking when onQuarterComplete throws', () => {
    const onComplete = vi.fn(() => {
      throw new Error('submit failed');
    });
    const ctrl = createAutoTickController(
      makeOptions({ quarter: 1, selectedActionsCount: 2, onQuarterComplete: onComplete }),
    );

    expect(() => vi.advanceTimersByTime(QUARTER_DURATION_MS_1X)).toThrow('submit failed');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(ctrl.getState().speed).toBe('pause');
    expect(ctrl.getState().isRunning).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    // Resuming via setSpeed(1) must restart the timer rather than staying deadlocked
    ctrl.setSpeed(1);
    expect(ctrl.getState().isRunning).toBe(true);
    expect(vi.getTimerCount()).toBe(1);
    ctrl.dispose();
  });
});
