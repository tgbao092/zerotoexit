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
  GameMode,
  MacroCycle,
  MarketNewsSnapshot,
  MarketSentimentId,
} from '../engine/types';
import type { AuthUser } from '../services/auth';

export type ActiveView = 'dashboard' | 'leaderboard' | 'history';

interface HeaderBarProps {
  quarter: number;
  maxQuarters: number;
  gameMode: GameMode;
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
  companyName: string;
  industryName: string;
  activeView: ActiveView;
  authUser: AuthUser | null;
  activeRoomCode?: string | null;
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
  companyName,
  industryName,
  activeView,
  authUser,
  activeRoomCode,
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
  const progressPct =
    gameMode === 'endless'
      ? 100
      : Math.min(100, Math.round((quarter / maxQuarters) * 100));
  const macroCfg = MACRO_CYCLE_CONFIG[macroCycle];

  let runwayConfig = {
    label: `${runway.toFixed(1)} tháng`,
    badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    statusText: 'An toàn',
    Icon: Clock,
  };

  if (runway === Infinity) {
    runwayConfig = {
      label: 'Tự chủ dòng tiền',
      badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
      statusText: 'Có lãi',
      Icon: ShieldCheck,
    };
  } else if (runway < 3) {
    runwayConfig = {
      label: `${runway.toFixed(1)} tháng`,
      badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
      statusText: 'Nguy cấp',
      Icon: AlertTriangle,
    };
  } else if (runway < 6) {
    runwayConfig = {
      label: `${runway.toFixed(1)} tháng`,
      badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
      statusText: 'Cảnh báo',
      Icon: AlertTriangle,
    };
  }

  const RunwayIcon = runwayConfig.Icon;

  return (
    <header className="border-b border-slate-800/90 bg-slate-900/85 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-col gap-3.5 px-4 py-3.5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <TrendingUp className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-zinc-50">
                Zero-to-Exit
              </h1>
              <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-medium text-zinc-200">
                {companyName}
              </span>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                {industryName}
              </span>
              {ipoTicker && (
                <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
                  IPO: {ipoTicker}
                </span>
              )}
              {gameMode === 'endless' && (
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${macroCfg.badgeClass}`}
                >
                  Vĩ mô: {macroCfg.label}
                </span>
              )}
              {marketSentiment && (
                <span
                  title={`Tâm lý Thị trường (${MARKET_SENTIMENT_CONFIG[marketSentiment].label}): ${MARKET_SENTIMENT_CONFIG[marketSentiment].effectSummary}${
                    newsSnapshot ? ` · Tin chốt ván: "${newsSnapshot.headline}"` : ''
                  }`}
                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${MARKET_SENTIMENT_CONFIG[marketSentiment].badgeClass}`}
                >
                  Thị trường: {MARKET_SENTIMENT_CONFIG[marketSentiment].shortLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {gameMode === 'endless'
                ? 'Financial Terminal · Chế độ Vô tận (Endless Mode)'
                : 'Financial Terminal · Trụ vững 16 quý để Exit'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <nav
            className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5"
            aria-label="Chế độ xem"
          >
            <button
              type="button"
              aria-current={activeView === 'dashboard' ? 'page' : undefined}
              onClick={() => onChangeView('dashboard')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                activeView === 'dashboard'
                  ? 'bg-slate-800 text-zinc-100'
                  : 'text-slate-400 hover:text-zinc-200'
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
                  ? 'bg-slate-800 text-zinc-100'
                  : 'text-slate-400 hover:text-zinc-200'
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
                    ? 'bg-slate-800 text-zinc-100'
                    : 'text-slate-400 hover:text-zinc-200'
                }`}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lịch sử ván chơi</span>
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Tiến độ
              </div>
              <div className="font-mono tabular-nums text-xs font-semibold text-zinc-100">
                {gameMode === 'endless'
                  ? `Quý ${quarter} (Endless)`
                  : `Quý ${quarter} / ${maxQuarters}`}
              </div>
            </div>
            <div
              className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800"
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

          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Định giá ước tính
              </div>
              <div className="font-mono tabular-nums text-xs font-semibold text-cyan-300">
                {formatCurrency(valuation)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5">
            <PieChart className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Cổ phần
              </div>
              <div className="font-mono tabular-nums text-xs font-semibold text-zinc-100">
                {equity}%
              </div>
            </div>
          </div>

          {hasIpoed && ipoTicker ? (
            <div
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 shadow-sm shadow-amber-500/10"
              title="Công ty đã niêm yết đại chúng"
            >
              <Landmark className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span className="font-mono">
                IPO: ${ipoTicker} · {formatCurrency(valuation)}
              </span>
            </div>
          ) : canIpo ? (
            <button
              type="button"
              onClick={onOpenIpo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 shadow-sm shadow-amber-500/20 transition-colors hover:bg-amber-500/30"
            >
              <Landmark className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Đăng ký IPO</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenIpo}
              title="Xem checklist điều kiện niêm yết IPO"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-amber-500/40 hover:text-amber-200"
            >
              <Lock className="h-3 w-3 text-slate-400" aria-hidden="true" />
              <Landmark className="h-3.5 w-3.5 text-amber-400/80" aria-hidden="true" />
              <span>Đăng ký IPO</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Luật chơi</span>
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-300 transition-colors hover:bg-sky-500/20"
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {activeRoomCode
                ? `Phòng ${activeRoomCode}`
                : 'Chơi nhiều người'}
            </span>
          </button>

          {authUser ? (
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs">
              <User className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span
                className="max-w-28 truncate font-medium text-zinc-200"
                title={authUser.email ?? authUser.displayName}
              >
                {authUser.displayName}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Đăng xuất"
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-zinc-100"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đăng nhập / Đăng ký</span>
            </button>
          )}

          {onSaveAndExitToHub && (
            <button
              type="button"
              onClick={onSaveAndExitToHub}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lưu &amp; Về Sảnh</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-slate-600 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chơi lại</span>
          </button>
        </div>
      </div>
    </header>
  );
}
