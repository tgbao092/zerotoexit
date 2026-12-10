import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Database,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { INDUSTRIES } from '../engine/constants';
import { getDailyChallengeConfig, getUtcDateString } from '../engine/daily';
import { formatCurrency } from '../engine/simulation';
import type { GameMode } from '../engine/types';
import {
  fetchLeaderboard,
  type EndingStatus,
  type LeaderboardEntry,
} from '../services/telemetry';

const STATUS_META: Record<
  EndingStatus,
  { label: string; badgeClass: string }
> = {
  ipo: {
    label: 'IPO',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  acquired: {
    label: 'M&A',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  sme: {
    label: 'SME',
    badgeClass: 'border-zinc-600 bg-zinc-800 text-zinc-200',
  },
  bankrupt: {
    label: 'Phá sản',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  burnout: {
    label: 'Kiệt sức',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
};

export function LeaderboardView() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [modeFilter, setModeFilter] = useState<'all' | 'daily' | GameMode>('all');
  const [status, setStatus] = useState<
    'loading' | 'ready' | 'not_configured' | 'error'
  >('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const todayUtc = getUtcDateString();
  const dailyConfig = getDailyChallengeConfig(todayUtc);
  const dailyIndustryName = INDUSTRIES[dailyConfig.industry]?.name ?? 'SaaS / AI';

  const loadData = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    setErrorMessage(null);
    const result =
      modeFilter === 'daily'
        ? await fetchLeaderboard(20, undefined, todayUtc)
        : await fetchLeaderboard(
            20,
            modeFilter === 'all' ? undefined : modeFilter,
          );
    if (requestId !== requestIdRef.current) return;

    if (result.ok) {
      setEntries(result.data);
      setStatus('ready');
    } else if (result.reason === 'not_configured') {
      setStatus('not_configured');
    } else {
      setErrorMessage(result.message ?? 'Không thể tải dữ liệu.');
      setStatus('error');
    }
  }, [modeFilter, todayUtc]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <section
      className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-5"
      aria-label="Bảng xếp hạng Top định giá công ty"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <Trophy className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              {modeFilter === 'daily'
                ? `Bảng xếp hạng Hôm nay (${todayUtc})`
                : 'Top Startup định giá cao nhất'}
            </h2>
            <p className="text-xs text-zinc-400">
              {modeFilter === 'daily'
                ? `Thử thách Daily · Ngành ${dailyIndustryName} · Seed chung toàn cầu`
                : 'Dữ liệu đồng bộ trực tiếp từ Supabase (startup_runs)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs"
            role="group"
            aria-label="Lọc theo chế độ chơi"
          >
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'daily', label: 'Hôm nay (Daily)' },
                { id: 'standard', label: 'Chuẩn 16Q' },
                { id: 'endless', label: 'Vô tận' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={modeFilter === opt.id}
                onClick={() => setModeFilter(opt.id)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  modeFilter === opt.id
                    ? 'bg-slate-800 text-zinc-100'
                    : 'text-slate-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={status === 'loading'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${status === 'loading' ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {status === 'loading' && (
        <div
          className="space-y-2.5"
          role="status"
          aria-busy="true"
          aria-label="Đang tải bảng xếp hạng"
        >
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-11 animate-pulse rounded-md bg-zinc-800/80"
            />
          ))}
        </div>
      )}

      {status === 'not_configured' && (
        <div
          role="status"
          className="rounded-lg border border-dashed border-zinc-700 bg-zinc-950/70 p-6 text-center"
        >
          <Database
            className="mx-auto h-8 w-8 text-zinc-500"
            aria-hidden="true"
          />
          <h3 className="mt-2 text-sm font-semibold text-zinc-200">
            Chưa cấu hình kết nối Supabase
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-zinc-400">
            Hãy tạo file <code className="text-zinc-200">.env</code> từ{' '}
            <code className="text-zinc-200">.env.example</code> với{' '}
            <code className="text-emerald-400">VITE_SUPABASE_URL</code> và{' '}
            <code className="text-emerald-400">VITE_SUPABASE_ANON_KEY</code>, sau
            đó chạy script trong{' '}
            <code className="text-zinc-200">supabase/schema.sql</code> trên
            Supabase SQL Editor.
          </p>
        </div>
      )}

      {status === 'error' && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-5 text-center"
        >
          <AlertCircle
            className="mx-auto h-7 w-7 text-rose-400"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-rose-200">
            Lỗi tải bảng xếp hạng: {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="mt-3 rounded-md border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
          >
            Thử lại
          </button>
        </div>
      )}

      {status === 'ready' && entries.length === 0 && (
        <div
          role="status"
          className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center"
        >
          <p className="text-sm font-medium text-zinc-300">
            Chưa có dữ liệu trên bảng xếp hạng
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Hoàn thành một ván chơi để tự động ghi nhận kết quả đầu tiên.
          </p>
        </div>
      )}

      {status === 'ready' && entries.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                <th scope="col" className="py-2.5 pr-3 font-medium">#</th>
                <th scope="col" className="py-2.5 pr-3 font-medium">Startup</th>
                <th scope="col" className="py-2.5 pr-3 font-medium">Founder</th>
                <th scope="col" className="py-2.5 pr-3 font-medium">Ngành</th>
                <th scope="col" className="py-2.5 pr-3 font-medium">Kết cục</th>
                <th scope="col" className="py-2.5 pr-3 text-right font-medium">Số quý</th>
                <th scope="col" className="py-2.5 pr-3 text-right font-medium">Cổ phần</th>
                <th scope="col" className="py-2.5 text-right font-medium">Định giá</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {entries.map((entry, idx) => {
                const meta = STATUS_META[entry.ending_status] ?? STATUS_META.sme;
                return (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-zinc-950/60"
                  >
                    <td className="tabular-nums py-3 pr-3 font-semibold text-zinc-400">
                      {idx + 1}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-zinc-100">
                      {entry.company_name}
                    </td>
                    <td className="py-3 pr-3 text-zinc-300">
                      {entry.founder_name}
                    </td>
                    <td className="py-3 pr-3">
                      <span className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                        {entry.industry}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="font-mono tabular-nums py-3 pr-3 text-right text-zinc-300">
                      {entry.game_mode === 'endless'
                        ? `${entry.quarters_survived}Q (Endless)`
                        : `${entry.quarters_survived}/16`}
                    </td>
                    <td className="tabular-nums py-3 pr-3 text-right text-zinc-300">
                      {Number(entry.founder_equity_pct)}%
                    </td>
                    <td className="tabular-nums py-3 text-right font-semibold text-emerald-400">
                      {formatCurrency(entry.final_valuation)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
