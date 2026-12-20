import { describe, expect, it } from 'vitest';
import { IPO_THRESHOLDS } from '../engine/difficulty';
import { createInitialState } from '../engine/simulation';
import {
  SFX_MUTE_STORAGE_KEY,
  isSfxMuted,
  playSfx,
  setSfxMuted,
} from '../services/sfx';
import {
  OFFICE_HOTSPOTS,
  OFFICE_TIER_2_QUARTER,
  OFFICE_TIER_2_REVENUE,
  OFFICE_TIER_2_VALUATION,
  OFFICE_TIER_3_QUARTER,
  computeOfficeTierFromState,
  computeRawOfficeTier,
  getMarketSentimentMeta,
  resolveMonotonicOfficeTier,
  shouldTriggerTierUpgrade,
} from './OfficeScene2D';

describe('OfficeScene2D tier progression and hotspot config', () => {
  it('computes exact GDD boundaries for Tier 1, Tier 2, and Tier 3', () => {
    expect(
      computeRawOfficeTier({
        valuation: OFFICE_TIER_2_VALUATION - 1,
        revenue: OFFICE_TIER_2_REVENUE - 1,
        quarter: OFFICE_TIER_2_QUARTER - 1,
        hasIpoed: false,
      }),
    ).toBe(1);

    expect(
      computeRawOfficeTier({
        valuation: OFFICE_TIER_2_VALUATION,
        revenue: 0,
        quarter: 1,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      computeRawOfficeTier({
        valuation: 0,
        revenue: OFFICE_TIER_2_REVENUE,
        quarter: 1,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      computeRawOfficeTier({
        valuation: 0,
        revenue: 0,
        quarter: OFFICE_TIER_2_QUARTER,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      computeRawOfficeTier({
        valuation: IPO_THRESHOLDS.endgameAcquisitionValuation - 1,
        revenue: 0,
        quarter: OFFICE_TIER_3_QUARTER - 1,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      computeRawOfficeTier({
        valuation: IPO_THRESHOLDS.endgameAcquisitionValuation,
        revenue: 0,
        quarter: 1,
        hasIpoed: false,
      }),
    ).toBe(3);

    expect(
      computeRawOfficeTier({
        valuation: 100_000,
        revenue: 10_000,
        quarter: 1,
        hasIpoed: true,
      }),
    ).toBe(3);

    expect(
      computeRawOfficeTier({
        valuation: 100_000,
        revenue: 10_000,
        quarter: OFFICE_TIER_3_QUARTER,
        hasIpoed: false,
      }),
    ).toBe(3);
  });

  it('keeps office tier monotonically non-decreasing within a run', () => {
    expect(
      resolveMonotonicOfficeTier(2, {
        valuation: 500_000,
        revenue: 20_000,
        quarter: 5,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      resolveMonotonicOfficeTier(3, {
        valuation: 1_000_000,
        revenue: 30_000,
        quarter: 6,
        hasIpoed: false,
      }),
    ).toBe(3);
  });

  it('derives Tier 1 on a fresh run and preserves peak tier from history', () => {
    const initial = createInitialState('saas_ai');
    expect(computeOfficeTierFromState(initial)).toBe(1);

    expect(
      computeOfficeTierFromState({
        valuation: 600_000,
        revenue: 25_000,
        quarter: 8,
        hasIpoed: false,
        history: [
          {
            valuation: IPO_THRESHOLDS.endgameAcquisitionValuation,
            revenue: 100_000,
            quarter: 7,
          },
        ],
      }),
    ).toBe(3);
  });

  it('maps all 4 market sentiment states to non-empty token-safe labels', () => {
    const states = ['tech_wave', 'capital_boom', 'macro_caution', null] as const;
    for (const s of states) {
      const meta = getMarketSentimentMeta(s);
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.summary.length).toBeGreaterThan(0);
      expect(meta.dotColor).toMatch(/^var\(--/);
      expect(meta.toneClass).not.toMatch(/#[0-9a-fA-F]{3,8}/);
      expect(meta.toneClass).not.toMatch(/text-[a-z]+-300/);
    }
  });

  it('defines exactly 5 unique hotspots inside normalized percentage bounds', () => {
    expect(OFFICE_HOTSPOTS).toHaveLength(5);
    const ids = new Set(OFFICE_HOTSPOTS.map((h) => h.id));
    expect(ids.size).toBe(5);
    for (const spot of OFFICE_HOTSPOTS) {
      expect(spot.x).toBeGreaterThan(0);
      expect(spot.x).toBeLessThan(100);
      expect(spot.y).toBeGreaterThan(0);
      expect(spot.y).toBeLessThan(100);
    }
  });

  it('triggers tier upgrade effect only when tier increases in the same session', () => {
    expect(shouldTriggerTierUpgrade(null, { sessionKey: 'run1:solo', tier: 2 })).toBe(
      false,
    );
    expect(
      shouldTriggerTierUpgrade(
        { sessionKey: 'run1:solo', tier: 2 },
        { sessionKey: 'run2:solo', tier: 3 },
      ),
    ).toBe(false);
    expect(
      shouldTriggerTierUpgrade(
        { sessionKey: 'run1:solo', tier: 2 },
        { sessionKey: 'run1:solo', tier: 2 },
      ),
    ).toBe(false);
    expect(
      shouldTriggerTierUpgrade(
        { sessionKey: 'run1:solo', tier: 3 },
        { sessionKey: 'run1:solo', tier: 1 },
      ),
    ).toBe(false);
    expect(
      shouldTriggerTierUpgrade(
        { sessionKey: 'run1:solo', tier: 1 },
        { sessionKey: 'run1:solo', tier: 2 },
      ),
    ).toBe(true);
    expect(
      shouldTriggerTierUpgrade(
        { sessionKey: 'run1:solo', tier: 2 },
        { sessionKey: 'run1:solo', tier: 3 },
      ),
    ).toBe(true);
  });
});

describe('sfx Web Audio helper', () => {
  it('handles missing AudioContext and throwing localStorage safely', () => {
    const origStorageDesc = Object.getOwnPropertyDescriptor(
      globalThis,
      'localStorage',
    );
    const origAudioDesc = Object.getOwnPropertyDescriptor(
      globalThis,
      'AudioContext',
    );

    try {
      Object.defineProperty(globalThis, 'AudioContext', {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        get() {
          throw new Error('storage disabled');
        },
      });

      setSfxMuted(false);
      expect(isSfxMuted()).toBe(false);
      expect(playSfx('hotspot')).toBe(false);
      setSfxMuted(true);
      expect(isSfxMuted()).toBe(true);
      expect(playSfx('quarter_complete')).toBe(false);
    } finally {
      setSfxMuted(false);
      if (origStorageDesc) {
        Object.defineProperty(globalThis, 'localStorage', origStorageDesc);
      } else {
        delete (globalThis as Record<string, unknown>).localStorage;
      }
      if (origAudioDesc) {
        Object.defineProperty(globalThis, 'AudioContext', origAudioDesc);
      } else {
        delete (globalThis as Record<string, unknown>).AudioContext;
      }
    }
  });

  it('schedules oscillators when unmuted and skips when muted', () => {
    const store = new Map<string, string>();
    const origStorageDesc = Object.getOwnPropertyDescriptor(
      globalThis,
      'localStorage',
    );
    const origAudioDesc = Object.getOwnPropertyDescriptor(
      globalThis,
      'AudioContext',
    );

    let oscCount = 0;
    let resumeCalls = 0;
    class MockAudioContext {
      currentTime = 1;
      state: AudioContextState = 'suspended';
      destination = {};
      resume() {
        resumeCalls += 1;
        this.state = 'running';
        return Promise.resolve();
      }
      createOscillator() {
        oscCount += 1;
        return {
          type: 'sine' as OscillatorType,
          frequency: { setValueAtTime() {} },
          connect() {},
          start() {},
          stop() {},
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime() {},
            linearRampToValueAtTime() {},
          },
          connect() {},
        };
      }
    }

    try {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
        },
      });
      Object.defineProperty(globalThis, 'AudioContext', {
        configurable: true,
        value: MockAudioContext,
      });

      setSfxMuted(false);
      expect(store.get(SFX_MUTE_STORAGE_KEY)).toBe('0');
      expect(playSfx('hotspot')).toBe(true);
      expect(oscCount).toBe(1);
      expect(resumeCalls).toBe(1);
      expect(playSfx('quarter_complete')).toBe(true);
      expect(oscCount).toBe(3);
      expect(playSfx('tier_up')).toBe(true);
      expect(oscCount).toBe(6);

      setSfxMuted(true);
      expect(store.get(SFX_MUTE_STORAGE_KEY)).toBe('1');
      expect(playSfx('tier_up')).toBe(false);
      expect(oscCount).toBe(6);
    } finally {
      setSfxMuted(false);
      if (origStorageDesc) {
        Object.defineProperty(globalThis, 'localStorage', origStorageDesc);
      } else {
        delete (globalThis as Record<string, unknown>).localStorage;
      }
      if (origAudioDesc) {
        Object.defineProperty(globalThis, 'AudioContext', origAudioDesc);
      } else {
        delete (globalThis as Record<string, unknown>).AudioContext;
      }
    }
  });
});
