import { AlertTriangle, Compass, DollarSign, Heart, X } from 'lucide-react';
import {
  MORALE_BURNOUT_STREAK_LIMIT,
  type MoraleWarningState,
  type RunwayWarningState,
} from '../engine/simulation';
import type { GamePhase } from '../engine/types';

export type RunwayBannerState =
  | {
      kind: 'critical';
      title: string;
      description: string;
      runwayLabel: string;
    }
  | {
      kind: 'caution';
      title: string;
      description: string;
      runwayLabel: string;
    }
  | {
      kind: 'onboarding';
      step: 1 | 2 | 3;
      title: string;
      description: string;
    };

const EARLY_ONBOARDING_TIPS: Record<
  1 | 2 | 3,
  { title: string; description: string }
> = {
  1: {
    title: 'Mẹo Quý 1/3 · Hiểu về Runway',
    description:
      'Runway = Tiền mặt / (Tiền đốt ròng mỗi tháng). Hãy giữ Runway ≥ 6 tháng để luôn chủ động đàm phán với nhà đầu tư.',
  },
  2: {
    title: 'Mẹo Quý 2/3 · Tránh bẫy Down-round',
    description:
      'Nếu đợi Runway tụt dưới 6 tháng (đặc biệt < 3 tháng) mới gọi vốn, bạn sẽ bị ép định giá, pha loãng nặng và dính Liquidation Preference 1.5x–2x.',
  },
  3: {
    title: 'Mẹo Quý 3/3 · Thời điểm Gọi vốn tốt nhất',
    description:
      'Hãy gọi vòng Thiên thần (Angel) hoặc Seed khi Runway còn ≥ 6–7 tháng và sản phẩm/tăng trưởng đang đi lên để giữ tối đa cổ phần Founder.',
  },
};

export function resolveRunwayBannerState(params: {
  runwayWarning: RunwayWarningState;
  quarter: number;
  phase: GamePhase;
  onboardingDismissed: boolean;
}): RunwayBannerState | null {
  const { runwayWarning, quarter, phase, onboardingDismissed } = params;
  if (phase === 'gameover') return null;

  if (
    runwayWarning.status === 'critical' ||
    runwayWarning.status === 'bankrupt'
  ) {
    const runwayLabel =
      runwayWarning.status === 'bankrupt'
        ? '0.0 tháng'
        : `${runwayWarning.runwayMonths.toFixed(1)} tháng`;
    return {
      kind: 'critical',
      runwayLabel,
      title: `Runway nguy cấp (${runwayLabel} < 3 tháng)`,
      description:
        'Nguy cơ cạn tiền rất cao và gọi vốn lúc này sẽ bị ép Down-round nặng (pha loãng cao + Liquidation Preference 1.5x–2x). Hãy gọi vốn khẩn cấp hoặc cắt burn ngay.',
    };
  }

  if (runwayWarning.status === 'caution') {
    const runwayLabel = `${runwayWarning.runwayMonths.toFixed(1)} tháng`;
    return {
      kind: 'caution',
      runwayLabel,
      title: `Runway thấp (${runwayLabel} < 6 tháng)`,
      description:
        'Gọi vốn sớm trước khi Runway rơi xuống dưới 3 tháng giúp bạn tránh bẫy Down-round (chiết khấu định giá và điều khoản 1.5x–2x Pref bất lợi).',
    };
  }

  if (runwayWarning.isEarlyQuarter && !onboardingDismissed) {
    const step = (quarter <= 1 ? 1 : quarter === 2 ? 2 : 3) as 1 | 2 | 3;
    const tip = EARLY_ONBOARDING_TIPS[step];
    return {
      kind: 'onboarding',
      step,
      title: tip.title,
      description: tip.description,
    };
  }

  return null;
}

export type MoraleBannerState = {
  kind: 'critical' | 'caution';
  morale: number;
  title: string;
  description: string;
};

export function resolveMoraleBannerState(params: {
  moraleWarning: MoraleWarningState;
  phase: GamePhase;
}): MoraleBannerState | null {
  const { moraleWarning, phase } = params;
  if (phase === 'gameover' || moraleWarning.status === 'healthy') return null;

  if (moraleWarning.status === 'critical') {
    const streakNote =
      moraleWarning.lowMoraleQuarters > 0
        ? ` (đã chạm đáy ${moraleWarning.lowMoraleQuarters}/${MORALE_BURNOUT_STREAK_LIMIT} quý)`
        : '';
    return {
      kind: 'critical',
      morale: moraleWarning.morale,
      title: `Tinh thần nguy cấp (${moraleWarning.morale}/100 < 25)`,
      description:
        `Hiệu suất và doanh thu đang bị suy giảm${streakNote}; nếu để tinh thần chạm đáy (0/100) ${MORALE_BURNOUT_STREAK_LIMIT} quý liên tiếp sẽ thua vì kiệt sức toàn diện. Hãy dùng thẻ "Chăm sóc đội ngũ" ngay.`,
    };
  }

  return {
    kind: 'caution',
    morale: moraleWarning.morale,
    title: `Tinh thần thấp (${moraleWarning.morale}/100 < 50)`,
    description:
      'Đội ngũ bắt đầu quá tải khi chạy Sprint liên tục. Hãy dùng thẻ "Chăm sóc đội ngũ" để phục hồi tinh thần trước khi rơi vào ngưỡng suy giảm hiệu suất (< 25).',
  };
}

interface RunwayOnboardingBannerProps {
  runwayWarning: RunwayWarningState;
  moraleWarning?: MoraleWarningState;
  quarter: number;
  phase: GamePhase;
  onboardingDismissed: boolean;
  canQuickFundraise: boolean;
  canQuickTeamCulture?: boolean;
  onSelectFundraise: () => void;
  onSelectTeamCulture?: () => void;
  onDismissOnboarding: () => void;
}

function getAlertToneClasses(isCritical: boolean) {
  return {
    container: isCritical
      ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-100'
      : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100',
    icon: isCritical
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-amber-600 dark:text-amber-400',
    body: isCritical
      ? 'text-rose-800 dark:text-rose-200'
      : 'text-amber-800 dark:text-amber-200',
    button: isCritical
      ? 'border-rose-300 bg-rose-600 text-white hover:bg-rose-500 dark:border-rose-500/50 dark:bg-rose-500 dark:text-slate-950 dark:hover:bg-rose-400'
      : 'border-amber-300 bg-amber-600 text-white hover:bg-amber-500 dark:border-amber-500/50 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400',
  };
}

export function RunwayOnboardingBanner({
  runwayWarning,
  moraleWarning,
  quarter,
  phase,
  onboardingDismissed,
  canQuickFundraise,
  canQuickTeamCulture = false,
  onSelectFundraise,
  onSelectTeamCulture,
  onDismissOnboarding,
}: RunwayOnboardingBannerProps) {
  const banner = resolveRunwayBannerState({
    runwayWarning,
    quarter,
    phase,
    onboardingDismissed,
  });
  const moraleBanner = moraleWarning
    ? resolveMoraleBannerState({ moraleWarning, phase })
    : null;

  if (!banner && !moraleBanner) return null;

  const runwayNode = (() => {
    if (!banner) return null;
    if (banner.kind === 'onboarding') {
      return (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/90 px-4 py-2.5 text-xs text-sky-900 dark:border-sky-500/35 dark:bg-sky-500/10 dark:text-sky-100"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Compass
              className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold">{banner.title}: </span>
              <span className="text-sky-800 dark:text-sky-200">
                {banner.description}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissOnboarding}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-300 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-sky-800 transition-colors hover:bg-white dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200 dark:hover:bg-sky-500/25"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            <span>Đã hiểu · Bỏ qua</span>
          </button>
        </div>
      );
    }

    const isCritical = banner.kind === 'critical';
    const tone = getAlertToneClasses(isCritical);
    return (
      <div
        role={isCritical ? 'alert' : 'status'}
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${tone.container}`}
      >
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <AlertTriangle
            className={`mt-0.5 h-4 w-4 shrink-0 ${tone.icon}`}
            aria-hidden="true"
          />
          <div>
            <span className="font-semibold tabular-nums">{banner.title}: </span>
            <span className={tone.body}>{banner.description}</span>
          </div>
        </div>
        {canQuickFundraise && (
          <button
            type="button"
            onClick={onSelectFundraise}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${tone.button}`}
          >
            <DollarSign className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chọn Gọi vốn</span>
          </button>
        )}
      </div>
    );
  })();

  const moraleNode = (() => {
    if (!moraleBanner) return null;
    const isCritical = moraleBanner.kind === 'critical';
    const tone = getAlertToneClasses(isCritical);
    return (
      <div
        role={isCritical ? 'alert' : 'status'}
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${tone.container}`}
      >
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <Heart
            className={`mt-0.5 h-4 w-4 shrink-0 ${tone.icon}`}
            aria-hidden="true"
          />
          <div>
            <span className="font-semibold tabular-nums">
              {moraleBanner.title}:{' '}
            </span>
            <span className={tone.body}>{moraleBanner.description}</span>
          </div>
        </div>
        {canQuickTeamCulture && onSelectTeamCulture && (
          <button
            type="button"
            onClick={onSelectTeamCulture}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${tone.button}`}
          >
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chọn Chăm sóc đội ngũ</span>
          </button>
        )}
      </div>
    );
  })();

  return (
    <div className="space-y-2">
      {runwayNode}
      {moraleNode}
    </div>
  );
}
