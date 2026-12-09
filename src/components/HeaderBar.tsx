import {
  AlertTriangle,
  Clock,
  LayoutDashboard,
  PieChart,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { calculateRunwayMonths } from '../engine/simulation';

interface HeaderBarProps {
  quarter: number;
  maxQuarters: number;
  cash: number;
  revenue: number;
  burnRate: number;
  equity: number;
  companyName: string;
  industry: string;
  activeView: 'dashboard' | 'leaderboard';
  onChangeView: (view: 'dashboard' | 'leaderboard') => void;
  onReset: () => void;
}

export function HeaderBar({
  quarter,
  maxQuarters,
  cash,
  revenue,
  burnRate,
  equity,
  companyName,
  industry,
  activeView,
  onChangeView,
  onReset,
}: HeaderBarProps) {
  const runway = calculateRunwayMonths(cash, revenue, burnRate);
  const progressPct = Math.min(100, Math.round((quarter / maxQuarters) * 100));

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
    <header className="border-b border-zinc-800 bg-zinc-900/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <TrendingUp className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-zinc-50">
                Zero-to-Exit
              </h1>
              <span className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-xs font-medium text-zinc-200">
                {companyName}
              </span>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                {industry}
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Mô phỏng chiến thuật khởi nghiệp · Trụ vững 16 quý để Exit
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <nav
            className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5"
            aria-label="Chế độ xem"
          >
            <button
              type="button"
              aria-current={activeView === 'dashboard' ? 'page' : undefined}
              onClick={() => onChangeView('dashboard')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                activeView === 'dashboard'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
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
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bảng xếp hạng</span>
            </button>
          </nav>

          <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                Tiến độ
              </div>
              <div className="tabular-nums text-sm font-semibold text-zinc-100">
                Quý {quarter} / {maxQuarters}
              </div>
            </div>
            <div
              className="h-2 w-16 overflow-hidden rounded-full bg-zinc-800"
              role="progressbar"
              aria-valuenow={quarter}
              aria-valuemin={1}
              aria-valuemax={maxQuarters}
              aria-label="Tiến độ 16 quý"
            >
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${runwayConfig.badgeClass}`}
            aria-label={`Runway: ${runwayConfig.label} (${runwayConfig.statusText})`}
          >
            <RunwayIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-[11px] uppercase tracking-wider opacity-80">
                Runway ({runwayConfig.statusText})
              </div>
              <div className="tabular-nums text-sm font-semibold">
                {runwayConfig.label}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
            <PieChart className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            <div>
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                Cổ phần
              </div>
              <div className="tabular-nums text-sm font-semibold text-zinc-100">
                {equity}%
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chơi lại</span>
          </button>
        </div>
      </div>
    </header>
  );
}
