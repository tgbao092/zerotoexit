import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  History,
  RefreshCw,
} from 'lucide-react';
import { ACTION_DEFINITIONS } from '../engine/actions';
import { formatCurrency } from '../engine/simulation';
import {
  fetchRunQuarterlyLogs,
  fetchUserRuns,
  type LeaderboardEntry,
  type QuarterlyLogEntry,
} from '../services/telemetry';
import { ENDING_STATUS_META } from '../services/theme';

interface RunHistoryViewProps {
  userId: string;
}

export function RunHistoryView({ userId }: RunHistoryViewProps) {
  const [runs, setRuns] = useState<LeaderboardEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
  const [logsByRun, setLogsByRun] = useState<Record<string, QuarterlyLogEntry[]>>(
    {},
  );
  const [logErrorsByRun, setLogErrorsByRun] = useState<
    Record<string, string | null>
  >({});
  const [loadingLogsFor, setLoadingLogsFor] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const loadRuns = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setStatus('loading');
    setErrorMessage(null);
    const res = await fetchUserRuns(userId, 30);
    if (reqId !== requestIdRef.current) return;

    if (res.ok) {
      setRuns(res.data);
      setStatus('ready');
    } else {
      setErrorMessage(res.message ?? 'Không thể tải lịch sử ván chơi.');
      setStatus('error');
    }
  }, [userId]);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const handleToggleRun = async (runId: string) => {
    if (expandedRunId === runId) {
      setExpandedRunId(null);
      return;
    }

    setExpandedRunId(runId);
    if (logsByRun[runId]) return;

    setLoadingLogsFor(runId);
    setLogErrorsByRun((prev) => ({ ...prev, [runId]: null }));
    const res = await fetchRunQuarterlyLogs(runId);
    setLoadingLogsFor((curr) => (curr === runId ? null : curr));
    if (res.ok) {
      setLogsByRun((prev) => ({ ...prev, [runId]: res.data }));
    } else {
      setLogErrorsByRun((prev) => ({
        ...prev,
        [runId]: res.message ?? 'Không thể tải chi tiết các quý.',
      }));
    }
  };

  return (
    <section
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs dark:shadow-none"
      aria-label="Lịch sử ván chơi cá nhân"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-600 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-400">
            <History className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Lịch sử ván chơi của tôi
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Nhấp vào từng ván để xem chi tiết diễn biến 16 quý từ{' '}
              <code>quarterly_logs</code>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadRuns()}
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

      {status === 'loading' && (
        <div
          className="space-y-2.5"
          role="status"
          aria-busy="true"
          aria-label="Đang tải lịch sử ván chơi"
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-lg bg-[var(--bg-elevated)]"
            />
          ))}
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
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void loadRuns()}
            className="mt-3 rounded-md border border-rose-300 bg-rose-100 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-200 dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-100 dark:hover:bg-rose-500/30"
          >
            Thử lại
          </button>
        </div>
      )}

      {status === 'ready' && runs.length === 0 && (
        <div
          role="status"
          className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-8 text-center"
        >
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Bạn chưa có ván chơi nào được lưu với tài khoản này
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Hãy hoàn thành một ván chơi để lưu kết quả và phân tích chi tiết tại đây.
          </p>
        </div>
      )}

      {status === 'ready' && runs.length > 0 && (
        <div className="space-y-2.5">
          {runs.map((run) => {
            const meta = ENDING_STATUS_META[run.ending_status] ?? ENDING_STATUS_META.sme;
            const isExpanded = expandedRunId === run.id;
            const founderEquityValue = Math.round(
              run.final_valuation * (Number(run.founder_equity_pct) / 100),
            );
            const logs = logsByRun[run.id];

            return (
              <div
                key={run.id}
                className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => void handleToggleRun(run.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-elevated)]"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {run.company_name}
                    </span>
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                      {run.industry}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[var(--text-secondary)]">
                      {run.quarters_survived}/16 quý
                    </span>
                  </div>

                  <div className="flex items-center gap-4 font-mono tabular-nums text-xs">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Định giá: {formatCurrency(run.final_valuation)}
                    </span>
                    <span className="text-sky-600 dark:text-sky-400">
                      {run.ending_status === 'ipo' ? 'Cổ phần Founder' : 'Founder'} (
                      {Number(run.founder_equity_pct)}%):{' '}
                      {formatCurrency(founderEquityValue)}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    {loadingLogsFor === run.id ? (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Đang tải nhật ký từng quý...
                      </p>
                    ) : logErrorsByRun[run.id] ? (
                      <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                        {logErrorsByRun[run.id]}
                      </p>
                    ) : !logs || logs.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        Không có dữ liệu chi tiết từng quý cho ván này.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                              <th scope="col" className="py-2 pr-3 font-medium">
                                Quý
                              </th>
                              <th
                                scope="col"
                                className="py-2 pr-3 text-right font-medium"
                              >
                                Tiền mặt
                              </th>
                              <th
                                scope="col"
                                className="py-2 pr-3 text-right font-medium"
                              >
                                Doanh thu
                              </th>
                              <th
                                scope="col"
                                className="py-2 pr-3 text-right font-medium"
                              >
                                Burn
                              </th>
                              <th
                                scope="col"
                                className="py-2 pr-3 text-right font-medium"
                              >
                                SP / Morale
                              </th>
                              <th scope="col" className="py-2 font-medium">
                                Quyết định &amp; Sự kiện
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border-subtle)]">
                            {logs.map((log) => {
                              const actionTitles = (
                                log.decisions_made?.actions ?? []
                              )
                                .map((id) => ACTION_DEFINITIONS[id]?.title ?? id)
                                .join(' · ');
                              return (
                                <tr key={log.id}>
                                  <td className="font-mono tabular-nums py-2 pr-3 font-semibold text-[var(--text-primary)]">
                                    Q{log.quarter_number}
                                  </td>
                                  <td className="font-mono tabular-nums py-2 pr-3 text-right text-emerald-600 dark:text-emerald-400">
                                    {formatCurrency(log.cash_balance)}
                                  </td>
                                  <td className="font-mono tabular-nums py-2 pr-3 text-right text-sky-600 dark:text-sky-400">
                                    {formatCurrency(log.revenue)}
                                  </td>
                                  <td className="font-mono tabular-nums py-2 pr-3 text-right text-amber-600 dark:text-amber-400">
                                    {formatCurrency(log.burn_rate)}
                                  </td>
                                  <td className="font-mono tabular-nums py-2 pr-3 text-right text-[var(--text-secondary)]">
                                    {log.product_score} / {log.morale}
                                  </td>
                                  <td className="py-2 text-[var(--text-secondary)]">
                                    <div>{actionTitles}</div>
                                    <div className="text-[11px] text-[var(--text-muted)]">
                                      {log.event_triggered}
                                      {log.decisions_made?.event_choice
                                        ? ` (${log.decisions_made.event_choice})`
                                        : ''}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
