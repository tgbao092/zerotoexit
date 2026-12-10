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
  type LeaderboardEntry,
} from '../services/telemetry';
import { ENDING_STATUS_META } from '../services/theme';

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
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs dark:shadow-none"
      aria-label="Bảng xếp hạng Top định giá công ty"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400">
            <Trophy className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {modeFilter === 'daily'
                ? `Bảng xếp hạng Hôm nay (${todayUtc})`
                : 'Top Startup định giá cao nhất'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {modeFilter === 'daily'
                ? `Thử thách Daily · Ngành ${dailyIndustryName} · Seed chung toàn cầu`
                : 'Dữ liệu đồng bộ trực tiếp từ Supabase (startup_runs)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-xs"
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
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs dark:shadow-none'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:opacity-50"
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
              className="h-11 animate-pulse rounded-md bg-[var(--bg-elevated)]"
            />
          ))}
        </div>
      )}

      {status === 'not_configured' && (
        <div
          role="status"
          className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-center"
        >
          <Database
            className="mx-auto h-8 w-8 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <h3 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
            Chưa cấu hình kết nối Supabase
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
            Hãy tạo file <code className="text-[var(--text-primary)]">.env</code> từ{' '}
            <code className="text-[var(--text-primary)]">.env.example</code> với{' '}
            <code className="text-emerald-600 dark:text-emerald-400">VITE_SUPABASE_URL</code> và{' '}
            <code className="text-emerald-600 dark:text-emerald-400">VITE_SUPABASE_ANON_KEY</code>, sau
            đó chạy script trong{' '}
            <code className="text-[var(--text-primary)]">supabase/schema.sql</code> trên
            Supabase SQL Editor.
          </p>
        </div>
      )}

      {status === 'error' && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-5 text-center dark:border-rose-500/30 dark:bg-rose-500/10"
        >
          <AlertCircle
            className="mx-auto h-7 w-7 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-rose-800 dark:text-rose-200">
            Lỗi tải bảng xếp hạng: {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="mt-3 rounded-md border border-rose-300 bg-rose-100 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-200 dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-100 dark:hover:bg-rose-500/30"
          >
            Thử lại
          </button>
        </div>
      )}

      {status === 'ready' && entries.length === 0 && (
        <div
          role="status"
          className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-8 text-center"
        >
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Chưa có dữ liệu trên bảng xếp hạng
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Hoàn thành một ván chơi để tự động ghi nhận kết quả đầu tiên.
          </p>
        </div>
      )}

      {status === 'ready' && entries.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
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
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {entries.map((entry, idx) => {
                const meta = ENDING_STATUS_META[entry.ending_status] ?? ENDING_STATUS_META.sme;
                return (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <td className="tabular-nums py-3 pr-3 font-semibold text-[var(--text-muted)]">
                      {idx + 1}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-[var(--text-primary)]">
                      {entry.company_name}
                    </td>
                    <td className="py-3 pr-3 text-[var(--text-secondary)]">
                      {entry.founder_name}
                    </td>
                    <td className="py-3 pr-3">
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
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
                    <td className="font-mono tabular-nums py-3 pr-3 text-right text-[var(--text-secondary)]">
                      {entry.game_mode === 'endless'
                        ? `${entry.quarters_survived}Q (Endless)`
                        : `${entry.quarters_survived}/16`}
                    </td>
                    <td className="font-mono tabular-nums py-3 pr-3 text-right text-[var(--text-secondary)]">
                      {Number(entry.founder_equity_pct)}%
                    </td>
                    <td className="font-mono tabular-nums py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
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
