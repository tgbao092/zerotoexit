import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  getMoraleWarningState,
  getRunwayWarningState,
} from '../engine/simulation';
import {
  resolveMoraleBannerState,
  resolveRunwayBannerState,
} from './RunwayOnboardingBanner';

describe('resolveRunwayBannerState (feat/runway-onboarding)', () => {
  it('shows quarter-tailored onboarding in Q1-Q3 when healthy and not dismissed', () => {
    const base = createInitialState('saas_ai');
    const q1 = getRunwayWarningState({
      ...base,
      cash: 400_000,
      revenue: 50_000,
      lastQuarterBurn: 100_000,
      quarter: 1,
    });
    const r1 = resolveRunwayBannerState({
      runwayWarning: q1,
      quarter: 1,
      phase: 'planning',
      onboardingDismissed: false,
    });
    expect(r1?.kind).toBe('onboarding');
    if (r1?.kind === 'onboarding') {
      expect(r1.step).toBe(1);
      expect(r1.title).toContain('Quý 1/3');
    }

    const q2 = getRunwayWarningState({ ...base, cash: 400_000, quarter: 2 });
    const r2 = resolveRunwayBannerState({
      runwayWarning: q2,
      quarter: 2,
      phase: 'planning',
      onboardingDismissed: false,
    });
    expect(r2?.kind).toBe('onboarding');
    if (r2?.kind === 'onboarding') {
      expect(r2.step).toBe(2);
      expect(r2.title).toContain('Down-round');
      expect(r2.description).toContain('Liquidation Preference');
    }

    const q3 = getRunwayWarningState({ ...base, cash: 400_000, quarter: 3 });
    const r3 = resolveRunwayBannerState({
      runwayWarning: q3,
      quarter: 3,
      phase: 'planning',
      onboardingDismissed: false,
    });
    expect(r3?.kind).toBe('onboarding');
    if (r3?.kind === 'onboarding') {
      expect(r3.step).toBe(3);
    }
  });

  it('hides onboarding once dismissed or from Q4 onward when runway is healthy', () => {
    const base = createInitialState('saas_ai');
    const q2Healthy = getRunwayWarningState({
      ...base,
      cash: 400_000,
      revenue: 50_000,
      lastQuarterBurn: 100_000,
      quarter: 2,
    });
    expect(
      resolveRunwayBannerState({
        runwayWarning: q2Healthy,
        quarter: 2,
        phase: 'planning',
        onboardingDismissed: true,
      }),
    ).toBeNull();

    const q4Healthy = getRunwayWarningState({
      ...base,
      cash: 400_000,
      revenue: 50_000,
      lastQuarterBurn: 100_000,
      quarter: 4,
    });
    expect(
      resolveRunwayBannerState({
        runwayWarning: q4Healthy,
        quarter: 4,
        phase: 'planning',
        onboardingDismissed: false,
      }),
    ).toBeNull();
  });

  it('always surfaces <6m caution and <3m critical alerts even when onboarding is dismissed, and hides on gameover', () => {
    const base = createInitialState('saas_ai');
    const caution = getRunwayWarningState({
      ...base,
      cash: 90_000,
      revenue: 45_000,
      lastQuarterBurn: 105_000,
      quarter: 2,
    });
    const cautionBanner = resolveRunwayBannerState({
      runwayWarning: caution,
      quarter: 2,
      phase: 'planning',
      onboardingDismissed: true,
    });
    expect(cautionBanner?.kind).toBe('caution');

    const critical = getRunwayWarningState({
      ...base,
      cash: 30_000,
      revenue: 40_000,
      lastQuarterBurn: 100_000,
      quarter: 5,
    });
    const criticalBanner = resolveRunwayBannerState({
      runwayWarning: critical,
      quarter: 5,
      phase: 'planning',
      onboardingDismissed: true,
    });
    expect(criticalBanner?.kind).toBe('critical');

    expect(
      resolveRunwayBannerState({
        runwayWarning: critical,
        quarter: 5,
        phase: 'gameover',
        onboardingDismissed: true,
      }),
    ).toBeNull();
  });
});

describe('resolveMoraleBannerState (balance/morale-cliff-and-onboarding)', () => {
  it('stays hidden when morale >= 50 or on gameover, and guides to Chăm sóc đội ngũ below 50 and 25', () => {
    const base = createInitialState('saas_ai');
    const healthy = getMoraleWarningState({ ...base, morale: 50 });
    expect(
      resolveMoraleBannerState({ moraleWarning: healthy, phase: 'planning' }),
    ).toBeNull();

    const caution = getMoraleWarningState({ ...base, morale: 49 });
    const cautionBanner = resolveMoraleBannerState({
      moraleWarning: caution,
      phase: 'planning',
    });
    expect(cautionBanner?.kind).toBe('caution');
    expect(cautionBanner?.title).toContain('Tinh thần thấp');
    expect(cautionBanner?.description).toContain('Chăm sóc đội ngũ');

    const critical = getMoraleWarningState({ ...base, morale: 24 });
    const criticalBanner = resolveMoraleBannerState({
      moraleWarning: critical,
      phase: 'planning',
    });
    expect(criticalBanner?.kind).toBe('critical');
    expect(criticalBanner?.title).toContain('Tinh thần nguy cấp');
    expect(criticalBanner?.description).toContain('Chăm sóc đội ngũ');

    expect(
      resolveMoraleBannerState({ moraleWarning: critical, phase: 'gameover' }),
    ).toBeNull();
  });
});
