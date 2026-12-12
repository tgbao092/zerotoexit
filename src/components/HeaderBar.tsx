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
  PieChart,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { MACRO_CYCLE_CONFIG, MARKET_SENTIMENT_CONFIG } from '../engine/constants';
import { calculateRunwayMonths, formatCurrency } from '../engine/simulation';
import type {
  DifficultyLevel,
  FundingRoundRecord,
  GameMode,
  MacroCycle,
  MarketNewsSnapshot,
  MarketSentimentId,
} from '../engine/types';
import type { AuthUser } from '../services/auth';
import { getFundingObligations } from '../services/playtestLog';
import {
  MACRO_BADGE_CLASSES,
  SENTIMENT_BADGE_CLASSES,
  type ThemeMode,
} from '../services/theme';
import { ThemeToggleButton } from './ThemeToggleButton';

export type ActiveView = 'dashboard' | 'leaderboard' | 'history';

interface HeaderBarProps {
  quarter: number;
  maxQuarters: number;
  gameMode: GameMode;
  difficulty?: DifficultyLevel;
  macroCycle: MacroCycle;
  marketSentiment?: MarketSentimentId | null;
  newsSnapshot?: MarketNewsSnapshot | null;
  hasIpoed: boolean;
  ipoTicker: string | null;
  canIpo: boolean;
  cash: number;
  revenue: number;
  burnRate: number;
  valuation: number;
  equity: number;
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
}

export function HeaderBar({
  quarter,
  maxQuarters,
  gameMode,
  difficulty = 'standard',
  macroCycle,
  marketSentiment,
  newsSnapshot,
  hasIpoed,
  ipoTicker,
  canIpo,
  cash,
  revenue,
  burnRate,
  valuation,
  equity,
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

  let runwayConfig = {
    label: `${runway.toFixed(1)} tháng`,
    badgeClass:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300',
    statusText: 'An toàn',
    Icon: Clock,
  };

  if (runway === Infinity) {
    runwayConfig = {
      label: 'Tự chủ dòng tiền',
      badgeClass:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
      statusText: 'Có lãi',
      Icon: ShieldCheck,
    };
  } else if (runway < 3) {
    runwayConfig = {
      label: `${runway.toFixed(1)} tháng`,
      badgeClass:
        'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300',
      statusText: 'Nguy cấp',
      Icon: AlertTriangle,
    };
  } else if (runway < 6) {
    runwayConfig = {
      label: `${runway.toFixed(1)} tháng`,
      badgeClass:
        'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
      statusText: 'Cảnh báo',
      Icon: AlertTriangle,
    };
  }

  const RunwayIcon = runwayConfig.Icon;

  return (
    <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-col gap-3.5 px-4 py-3.5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
            <TrendingUp className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Zero-to-Exit
              </h1>
              <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]">
                {companyName}
              </span>
              <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                {industryName}
              </span>
              {difficulty === 'hard' && (
                <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300">
                  Hard
                </span>
              )}
              {ipoTicker && (
                <span className="rounded border border-cyan-200 bg-cyan-50 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-700 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-300">
                  IPO: {ipoTicker}
                </span>
              )}
              {gameMode === 'endless' && (
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${MACRO_BADGE_CLASSES[macroCycle]}`}
                >
                  Vĩ mô: {macroCfg.label}
                </span>
              )}
              {marketSentiment && (
                <span
                  title={`Tâm lý Thị trường (${MARKET_SENTIMENT_CONFIG[marketSentiment].label}): ${MARKET_SENTIMENT_CONFIG[marketSentiment].effectSummary}${
                    newsSnapshot ? ` · Tin chốt ván: "${newsSnapshot.headline}"` : ''
                  }`}
                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${SENTIMENT_BADGE_CLASSES[marketSentiment]}`}
                >
                  Thị trường: {MARKET_SENTIMENT_CONFIG[marketSentiment].shortLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {gameMode === 'endless'
                ? 'Financial Terminal · Chế độ Vô tận (Endless Mode)'
                : 'Financial Terminal · Trụ vững 16 quý để Exit'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <nav
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5"
            aria-label="Chế độ xem"
          >
            <button
              type="button"
              aria-current={activeView === 'dashboard' ? 'page' : undefined}
              onClick={() => onChangeView('dashboard')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                activeView === 'dashboard'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs dark:shadow-none'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bảng điều khiển</span>
            </button>
            <button
              type="button"
              aria-current={activeView === 'leaderboard' ? 'page' : undefined}
              onClick={() => onChangeView('leaderboard')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                activeView === 'leaderboard'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs dark:shadow-none'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  activeView === 'history'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs dark:shadow-none'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lịch sử ván chơi</span>
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Tiến độ
              </div>
              <div className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                {gameMode === 'endless'
                  ? `Quý ${quarter} (Endless)`
                  : `Quý ${quarter} / ${maxQuarters}`}
              </div>
            </div>
            <div
              className="h-1.5 w-14 overflow-hidden rounded-full bg-[var(--border-subtle)]"
              role="progressbar"
              aria-valuenow={quarter}
              aria-valuemin={1}
              aria-valuemax={maxQuarters}
              aria-label={
                gameMode === 'endless'
                  ? 'Tiến độ chế độ Vô tận'
                  : 'Tiến độ 16 quý'
              }
            >
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 ${runwayConfig.badgeClass}`}
            title="Runway = Tiền mặt / (Tiền đốt ròng mỗi tháng). Dưới 6 tháng: Cảnh báo (cân nhắc gọi vốn sớm) · Dưới 3 tháng: Nguy cấp (Down-round bị ép định giá & 1.5x–2x Pref) · Doanh thu ≥ Burn Rate: Tự chủ dòng tiền."
            aria-label={`Runway: ${runwayConfig.label} (${runwayConfig.statusText})`}
          >
            <RunwayIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-[10px] uppercase tracking-wider opacity-80">
                Runway ({runwayConfig.statusText})
              </div>
              <div className="font-mono tabular-nums text-xs font-semibold">
                {runwayConfig.label}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Định giá ước tính
              </div>
              <div className="font-mono tabular-nums text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                {formatCurrency(valuation)}
              </div>
            </div>
          </div>

          <div
            className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5"
            title={equityTooltip}
            aria-label={`Cổ phần Founder ${equity}%${hasExitObligations ? ' (có nghĩa vụ Nợ/Liq. Pref khi Exit)' : ''}`}
          >
            <PieChart className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <div>
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                <span>Cổ phần</span>
                {hasExitObligations && (
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500"
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                {equity}%
              </div>
            </div>
          </div>

          {hasIpoed && ipoTicker ? (
            <div
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 shadow-xs dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-200 dark:shadow-sm dark:shadow-amber-500/10"
              title="Công ty đã niêm yết đại chúng"
            >
              <Landmark className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                IPO: ${ipoTicker} · {formatCurrency(valuation)}
              </span>
            </div>
          ) : canIpo ? (
            <button
              type="button"
              onClick={onOpenIpo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 shadow-xs transition-colors hover:bg-amber-200 dark:border-amber-400/70 dark:bg-amber-500/20 dark:text-amber-200 dark:shadow-sm dark:shadow-amber-500/20 dark:hover:bg-amber-500/30"
            >
              <Landmark className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
              <span>Đăng ký IPO</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenIpo}
              title="Xem checklist điều kiện niêm yết IPO"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-amber-400/70 hover:text-amber-700 dark:hover:border-amber-500/40 dark:hover:text-amber-200"
            >
              <Lock className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
              <Landmark className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400/80" aria-hidden="true" />
              <span>Đăng ký IPO</span>
            </button>
          )}

          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />

          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Luật chơi</span>
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-700 transition-colors hover:bg-sky-100 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {activeRoomCode
                ? `Phòng ${activeRoomCode}`
                : 'Chơi nhiều người'}
            </span>
          </button>

          {authUser ? (
            <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs">
              <User className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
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
                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đăng nhập / Đăng ký</span>
            </button>
          )}

          {onSaveAndExitToHub && (
            <button
              type="button"
              onClick={onSaveAndExitToHub}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lưu &amp; Về Sảnh</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chơi lại</span>
          </button>
        </div>
      </div>
    </header>
  );
}
