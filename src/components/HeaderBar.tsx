import {
  AlertTriangle,
  BookOpen,
  Clock,
  History,
  Home,
  Landmark,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Pause,
  PieChart,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import {
  MACRO_CYCLE_CONFIG,
  MACRO_SHOCK_CONFIG,
  MARKET_REGIME_CONFIG,
  MARKET_SENTIMENT_CONFIG,
} from '../engine/constants';
import { calculateRunwayMonths, formatCurrency } from '../engine/simulation';
import type {
  DifficultyLevel,
  FundingRoundRecord,
  GameMode,
  MacroCycle,
  MacroShockId,
  MarketNewsSnapshot,
  MarketRegimeId,
  MarketSentimentId,
} from '../engine/types';
import type { AuthUser } from '../services/auth';
import type { AutoTickPauseReason, AutoTickSpeed } from '../hooks/useAutoTick';
import { getFundingObligations } from '../services/playtestLog';
import { type ThemeMode } from '../services/theme';
import { ThemeToggleButton } from './ThemeToggleButton';

const MACRO_TONE_CLASSES: Record<MacroCycle, string> = {
  boom: 'tone-positive',
  normal:
    'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
  recession: 'tone-danger',
};

const SENTIMENT_TONE_CLASSES: Record<MarketSentimentId, string> = {
  tech_wave: 'tone-info',
  capital_boom: 'tone-positive',
  macro_caution: 'tone-warning',
};

export type ActiveView = 'dashboard' | 'leaderboard' | 'history';

interface HeaderBarProps {
  quarter: number;
  maxQuarters: number;
  gameMode: GameMode;
  difficulty?: DifficultyLevel;
  macroCycle: MacroCycle;
  marketRegime?: MarketRegimeId;
  activeMacroShock?: MacroShockId | null;
  macroShockQuartersLeft?: number;
  marketSentiment?: MarketSentimentId | null;
  initialMarketSentiment?: MarketSentimentId | null;
  newsSnapshot?: MarketNewsSnapshot | null;
  hasIpoed: boolean;
  ipoTicker: string | null;
  canIpo: boolean;
  cash: number;
  revenue: number;
  burnRate: number;
  valuation: number;
  equity: number;
  techDebt?: number;
  fundingRounds?: FundingRoundRecord[];
  companyName: string;
  industryName: string;
  activeView: ActiveView;
  authUser: AuthUser | null;
  activeRoomCode?: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onChangeView: (view: ActiveView) => void;
  onOpenIpo: () => void;
  onOpenMultiplayer: () => void;
  onOpenAuth: () => void;
  onOpenGuide: () => void;
  onSaveAndExitToHub?: () => void;
  onSignOut: () => void;
  onReset: () => void;
  autoTick?: {
    progress: number;
    speed: AutoTickSpeed;
    pauseReason: AutoTickPauseReason;
    onChangeSpeed: (speed: AutoTickSpeed) => void;
  } | null;
}

export function HeaderBar({
  quarter,
  maxQuarters,
  gameMode,
  difficulty = 'standard',
  macroCycle,
  marketRegime,
  activeMacroShock,
  macroShockQuartersLeft = 0,
  marketSentiment,
  initialMarketSentiment,
  newsSnapshot,
  hasIpoed,
  ipoTicker,
  canIpo,
  cash,
  revenue,
  burnRate,
  valuation,
  equity,
  techDebt,
  fundingRounds = [],
  companyName,
  industryName,
  activeView,
  authUser,
  activeRoomCode,
  theme,
  onToggleTheme,
  onChangeView,
  onOpenIpo,
  onOpenMultiplayer,
  onOpenAuth,
  onOpenGuide,
  onSaveAndExitToHub,
  onSignOut,
  onReset,
  autoTick,
}: HeaderBarProps) {
  const runway = calculateRunwayMonths(cash, revenue, burnRate);
  const { convertibleDebt, liquidationPrefClaim } =
    getFundingObligations(fundingRounds);
  const hasExitObligations = convertibleDebt > 0 || liquidationPrefClaim > 0;
  const equityTooltipParts = [
    `Tỷ lệ cổ phần Founder (${equity}%) dùng để chia phần còn lại trong Exit Waterfall.`,
  ];
  if (convertibleDebt > 0) {
    equityTooltipParts.push(`Nợ Convertible Note: ${formatCurrency(convertibleDebt)}.`);
  }
  if (liquidationPrefClaim > 0) {
    equityTooltipParts.push(
      `Ưu tiên thanh lý NĐT (Liq. Pref): ${formatCurrency(liquidationPrefClaim)}.`,
    );
  }
  const equityTooltip = equityTooltipParts.join(' ');
  const progressPct =
    gameMode === 'endless'
      ? 100
      : Math.min(100, Math.round((quarter / maxQuarters) * 100));
  const macroCfg = MACRO_CYCLE_CONFIG[macroCycle];
  const hasSentimentShifted = Boolean(
    marketSentiment &&
      initialMarketSentiment &&
      marketSentiment !== initialMarketSentiment,
  );

  let runwayConfig = {
    label: `${runway.toFixed(1)} tháng`,
    badgeClass: 'tone-info',
    statusText: 'An toàn',
    Icon: Clock,
  };

  if (runway === Infinity) {
    runwayConfig = {
      label: 'Tự chủ dòng tiền',
      badgeClass: 'tone-positive',
      statusText: 'Có lãi',
      Icon: ShieldCheck,
    };
  } else if (runway < 3) {
    runwayConfig = {
      label: `${runway.toFixed(1)} tháng`,
      badgeClass: 'tone-danger',
      statusText: 'Nguy cấp',
      Icon: AlertTriangle,
    };
  } else if (runway < 6) {
    runwayConfig = {
      label: `${runway.toFixed(1)} tháng`,
      badgeClass: 'tone-warning',
      statusText: 'Cảnh báo',
      Icon: AlertTriangle,
    };
  }

  const RunwayIcon = runwayConfig.Icon;

  const utilityBtnClass =
    'inline-flex shrink-0 whitespace-nowrap cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-interactive)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]';

  return (
    <header className="surface-glass shrink-0 border-b border-[var(--border-subtle)] backdrop-blur-md">
      <div className="px-3 sm:px-4">
        <div className="flex flex-col gap-1.5 py-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--accent-primary)]/45 bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-cyan)] lg:hidden">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)]/45 bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] px-2 py-0.5 font-mono tabular-nums text-[11px] font-bold tracking-wide text-[var(--accent-primary-hover)]">
                  {gameMode === 'endless'
                    ? `LƯỢT Q${quarter} · VÔ TẬN`
                    : `LƯỢT Q${quarter} / ${maxQuarters}`}
                </span>
                <span className="max-w-[150px] truncate text-xs font-bold text-[var(--text-primary)] sm:max-w-none sm:text-[13px]">
                  {companyName}
                </span>
                <span className="hidden rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent-cyan)] sm:inline-flex">
                  {industryName}
                </span>
                {difficulty === 'hard' && (
                  <span className="tone-danger rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold">
                    HARD
                  </span>
                )}
                {ipoTicker && (
                  <span className="tone-valuation rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold">
                    IPO: {ipoTicker}
                  </span>
                )}
                {gameMode === 'endless' && (
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${MACRO_TONE_CLASSES[macroCycle]}`}
                  >
                    Vĩ mô: {macroCfg.label}
                  </span>
                )}
                {gameMode === 'standard' && marketRegime === 'efficiency_era' && (
                  <span
                    title={MARKET_REGIME_CONFIG.efficiency_era.effectSummary}
                    className="tone-warning hidden rounded border px-1.5 py-0.5 text-[10px] font-medium sm:inline-flex"
                  >
                    {MARKET_REGIME_CONFIG.efficiency_era.shortLabel}
                  </span>
                )}
                {gameMode === 'standard' && activeMacroShock && (
                  <span
                    title={`${MACRO_SHOCK_CONFIG[activeMacroShock].label}: ${MACRO_SHOCK_CONFIG[activeMacroShock].effectSummary}`}
                    className="tone-danger rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                  >
                    Sốc: {MACRO_SHOCK_CONFIG[activeMacroShock].shortLabel}
                    {macroShockQuartersLeft > 0 ? ` (${macroShockQuartersLeft}Q)` : ''}
                  </span>
                )}
                {marketSentiment && (
                  <span
                    title={`Tâm lý Thị trường (${MARKET_SENTIMENT_CONFIG[marketSentiment].label}): ${MARKET_SENTIMENT_CONFIG[marketSentiment].effectSummary}${
                      hasSentimentShifted
                        ? ' · Đã chuyển pha trong ván'
                        : newsSnapshot
                          ? ` · Tin chốt ván: "${newsSnapshot.headline}"`
                          : ''
                    }`}
                    className={`hidden items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${SENTIMENT_TONE_CLASSES[marketSentiment]}`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                    <span>{MARKET_SENTIMENT_CONFIG[marketSentiment].shortLabel}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="no-scrollbar flex w-full min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:gap-2 sm:overflow-visible lg:w-auto">
            <nav
              className="inline-flex shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 lg:hidden"
              aria-label="Chế độ xem"
            >
              <button
                type="button"
                aria-current={activeView === 'dashboard' ? 'page' : undefined}
                onClick={() => onChangeView('dashboard')}
                className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeView === 'dashboard'
                    ? 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bảng điều khiển</span>
              </button>
              <button
                type="button"
                aria-current={activeView === 'leaderboard' ? 'page' : undefined}
                onClick={() => onChangeView('leaderboard')}
                className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeView === 'leaderboard'
                    ? 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bảng xếp hạng</span>
              </button>
              {authUser && (
                <button
                  type="button"
                  aria-current={activeView === 'history' ? 'page' : undefined}
                  onClick={() => onChangeView('history')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    activeView === 'history'
                      ? 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lịch sử ván chơi</span>
                </button>
              )}
            </nav>

            {hasIpoed && ipoTicker ? (
              <div
                className="tone-warning inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold"
                title="Công ty đã niêm yết đại chúng"
              >
                <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-mono tabular-nums">
                  IPO: ${ipoTicker} · {formatCurrency(valuation)}
                </span>
              </div>
            ) : canIpo ? (
              <button
                type="button"
                onClick={onOpenIpo}
                className="tone-warning-interactive inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-warning)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-warning)] animate-pulse" aria-hidden="true" />
                <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đăng ký IPO</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenIpo}
                title="Xem checklist điều kiện niêm yết IPO"
                className={utilityBtnClass}
              >
                <Lock className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
                <Landmark className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Đăng ký IPO</span>
              </button>
            )}

            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />

            <button type="button" onClick={onOpenGuide} className={utilityBtnClass}>
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Luật chơi</span>
            </button>

            <button
              type="button"
              onClick={onOpenMultiplayer}
              className={`${utilityBtnClass} ${
                activeRoomCode
                  ? 'border-[var(--status-info)] text-[var(--status-info)]'
                  : ''
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {activeRoomCode ? `Phòng ${activeRoomCode}` : 'Chơi nhiều người'}
              </span>
            </button>

            {authUser ? (
              <div className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs">
                <User className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                <span
                  className="max-w-28 truncate font-medium text-[var(--text-primary)]"
                  title={authUser.email ?? authUser.displayName}
                >
                  {authUser.displayName}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Đăng xuất"
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            ) : (
              <button type="button" onClick={onOpenAuth} className={utilityBtnClass}>
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đăng nhập / Đăng ký</span>
              </button>
            )}

            {onSaveAndExitToHub && (
              <button
                type="button"
                onClick={onSaveAndExitToHub}
                className={utilityBtnClass}
              >
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lưu &amp; Về Sảnh</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReset}
              className={utilityBtnClass}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chơi lại</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/75 py-1.5 text-xs sm:flex-wrap">
          <div className="no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-initial sm:flex-wrap sm:gap-2 sm:overflow-visible">
            <div className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1">
              <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] sm:inline">
                Tiến độ
              </span>
              <span className="font-mono tabular-nums text-[11px] font-bold text-[var(--text-primary)]">
                {gameMode === 'endless'
                  ? `Q${quarter} (Vô tận)`
                  : `Q${quarter}/${maxQuarters}`}
              </span>
              {autoTick ? (
                <>
                  <div
                    className="h-1.5 w-14 overflow-hidden rounded-full bg-[var(--bg-elevated)] sm:w-16"
                    role="progressbar"
                    aria-valuenow={Math.round(autoTick.progress)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Tiến độ tự chạy trong quý"
                  >
                    <div
                      className={`h-full rounded-full ${
                        autoTick.progress === 0
                          ? 'transition-none'
                          : 'transition-[width] duration-200 ease-linear'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(0, autoTick.progress))}%`,
                        background:
                          autoTick.pauseReason === 'actions_incomplete'
                            ? 'var(--status-warning)'
                            : autoTick.speed === 'pause'
                              ? 'var(--text-muted)'
                              : 'linear-gradient(90deg, var(--accent-primary), var(--accent-cyan))',
                      }}
                    />
                  </div>
                  <div
                    role="group"
                    aria-label="Tốc độ tự chạy quý"
                    className="inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5"
                  >
                    <button
                      type="button"
                      aria-label="Tạm dừng"
                      title="Tạm dừng"
                      aria-pressed={autoTick.speed === 'pause'}
                      onClick={() => autoTick.onChangeSpeed('pause')}
                      className={`inline-flex cursor-pointer items-center justify-center rounded border px-1.5 py-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)] ${
                        autoTick.speed === 'pause'
                          ? 'border-[var(--accent-primary)]/50 bg-[var(--bg-surface)] text-[var(--accent-primary)]'
                          : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Pause className="h-3 w-3" aria-hidden="true" />
                    </button>
                    {([1, 2] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        aria-pressed={autoTick.speed === spd}
                        onClick={() => autoTick.onChangeSpeed(spd)}
                        className={`cursor-pointer rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)] ${
                          autoTick.speed === spd
                            ? 'border-[var(--accent-primary)]/50 bg-[var(--bg-surface)] text-[var(--accent-primary)]'
                            : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                  {autoTick.pauseReason === 'actions_incomplete' && (
                    <span
                      role="status"
                      className="tone-warning rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                    >
                      Chờ chọn đủ 2/2
                    </span>
                  )}
                </>
              ) : (
                <div
                  className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-[var(--bg-elevated)] sm:block"
                  role="progressbar"
                  aria-valuenow={quarter}
                  aria-valuemin={1}
                  aria-valuemax={maxQuarters}
                  aria-label={
                    gameMode === 'endless'
                      ? 'Tiến độ chế độ Vô tận'
                      : `Tiến độ ${maxQuarters} quý`
                  }
                >
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${progressPct}%`,
                      background:
                        'linear-gradient(90deg, var(--accent-primary), var(--accent-cyan))',
                    }}
                  />
                </div>
              )}
            </div>

            <div
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 ${runwayConfig.badgeClass}`}
              title="Runway = Tiền mặt / (Tiền đốt ròng mỗi tháng). Dưới 6 tháng: Cảnh báo (cân nhắc gọi vốn sớm) · Dưới 3 tháng: Nguy cấp (Down-round bị ép định giá & 1.5x–2x Pref) · Doanh thu ≥ Burn Rate: Tự chủ dòng tiền."
              aria-label={`Runway: ${runwayConfig.label} (${runwayConfig.statusText})`}
            >
              <RunwayIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="text-[10px] font-medium uppercase tracking-wider opacity-85">
                Runway<span className="hidden sm:inline"> ({runwayConfig.statusText})</span>:
              </span>
              <span className="font-mono tabular-nums text-xs font-semibold">
                {runwayConfig.label}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Định giá
              </span>
              <span className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                {formatCurrency(valuation)}
              </span>
            </div>

            <div
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1"
              title={equityTooltip}
              aria-label={`Cổ phần Founder ${equity}%${hasExitObligations ? ' (có nghĩa vụ Nợ/Liq. Pref khi Exit)' : ''}`}
            >
              <PieChart className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Cổ phần
              </span>
              {hasExitObligations && (
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--status-warning)]"
                  aria-hidden="true"
                />
              )}
              <span className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                {equity}%
              </span>
            </div>

            {typeof techDebt === 'number' && (
              <div
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 ${
                  techDebt >= 45
                    ? 'tone-danger'
                    : techDebt >= 30
                      ? 'tone-warning'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
                title="Nợ kỹ thuật: ≥ 30 bắt đầu mòn Chất lượng SP, ≥ 50 dễ gây sự cố hệ thống, Hard Mode yêu cầu ≤ 45 để IPO."
                aria-label={`Nợ kỹ thuật ${techDebt}/100`}
              >
                <span className="text-[10px] font-medium uppercase tracking-wider opacity-80">
                  Nợ KT
                </span>
                <span className="font-mono tabular-nums text-xs font-semibold">
                  {techDebt}/100
                </span>
              </div>
            )}
          </div>

          <p className="hidden text-[11px] text-[var(--text-muted)] xl:block">
            {gameMode === 'endless'
              ? 'Financial Terminal · Chế độ Vô tận (Endless Mode)'
              : `Financial Terminal · Trụ vững ${maxQuarters} quý để Exit`}
          </p>
        </div>
      </div>
    </header>
  );
}
