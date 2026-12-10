import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  CloudOff,
  Copy,
  Loader2,
  RotateCcw,
  Skull,
  Trophy,
} from 'lucide-react';
import { formatCurrency } from '../engine/simulation';
import type { DifficultyLevel, EndgameReport } from '../engine/types';

export type SyncStatus =
  | 'idle'
  | 'saving'
  | 'saved'
  | 'not_configured'
  | 'error';

interface EndgameModalProps {
  report: EndgameReport;
  equity: number;
  difficulty?: DifficultyLevel;
  syncStatus: SyncStatus;
  syncError: string | null;
  onRetrySync: () => void;
  onOpenLeaderboard: () => void;
  onRestart: () => void;
}

export function EndgameModal({
  report,
  equity,
  difficulty = 'standard',
  syncStatus,
  syncError,
  onRetrySync,
  onOpenLeaderboard,
  onRestart,
}: EndgameModalProps) {
  const restartRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    restartRef.current?.focus();
  }, []);

  const isVictory = report.victory;

  const failureHeadline =
    report.failureReason === 'bankruptcy'
      ? 'Phá sản — Cạn kiệt tiền mặt'
      : report.failureReason === 'waterfall_wipeout'
        ? 'Thoái vốn trắng tay — Bẫy Liquidation Preference / Nợ'
        : 'Tan rã — Đội ngũ kiệt sức';

  const handleCopySummary = async () => {
    const headline = isVictory
      ? report.exitTitle ?? 'Hoàn thành Zero-to-Exit'
      : failureHeadline;
    const text = isVictory
      ? `Zero-to-Exit | ${headline} | Trụ vững ${report.quartersSurvived} quý | Định giá: ${formatCurrency(report.valuation)} | Cổ phần: ${equity}% (${formatCurrency(report.founderPayout)})`
      : `Zero-to-Exit | ${headline} tại Quý ${report.quartersSurvived} | Doanh thu cuối: ${formatCurrency(report.finalRevenue)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="endgame-modal-title"
    >
      <div
        className={`my-auto w-full max-w-lg rounded-xl border bg-[var(--bg-surface)] p-6 shadow-xl dark:shadow-none ${
          isVictory
            ? 'border-emerald-300 dark:border-emerald-500/45 dark:shadow-[0_0_36px_rgba(16,185,129,0.14)]'
            : 'border-rose-300 dark:border-rose-500/40'
        }`}
      >
        <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5 text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
          <span>
            Zero-to-Exit · Chứng nhận kết quả
            {difficulty === 'hard' ? ' · Hard' : ''}
          </span>
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Sao chép tóm tắt thành tích</span>
              </>
            )}
          </button>
        </div>
        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
              isVictory
                ? 'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-400'
                : 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-400'
            }`}
          >
            {isVictory ? (
              <Award className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Skull className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              {isVictory
                ? report.exitTier === 'ipo'
                  ? `Niêm yết thành công tại Quý ${report.quartersSurvived}`
                  : report.exitTier === 'acquisition'
                    ? `Thoái vốn M&A tại Quý ${report.quartersSurvived}`
                    : `Hoàn thành ${report.quartersSurvived} Quý — Phá đảo`
                : `Thất bại tại Quý ${report.quartersSurvived}`}
            </div>
            <h2
              id="endgame-modal-title"
              className="text-lg font-semibold text-[var(--text-primary)]"
            >
              {isVictory ? report.exitTitle : failureHeadline}
            </h2>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          {isVictory ? report.exitSummary : report.failureSummary}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
          {isVictory ? (
            <>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Định giá công ty
                </div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(report.valuation)}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Founder thực nhận ({equity}%)
                </div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-sky-600 dark:text-sky-400">
                  {formatCurrency(report.founderPayout)}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Doanh thu Quý {report.quartersSurvived}
                </div>
                <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                  {formatCurrency(report.finalRevenue)}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Tăng trưởng doanh thu
                </div>
                <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                  {report.revenueGrowthMultiple}x so với khởi điểm
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Số quý trụ vững
                </div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)]">
                  {report.quartersSurvived} / 16
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Doanh thu cuối cùng
                </div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-sky-600 dark:text-sky-400">
                  {formatCurrency(report.finalRevenue)}
                </div>
              </div>
            </>
          )}
        </div>

        {isVictory && report.waterfall && (
          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs">
            <div className="mb-2 font-semibold text-[var(--text-primary)]">
              Bảng phân bổ tiền Exit (Exit Waterfall)
            </div>
            <div className="space-y-1 font-mono tabular-nums text-[11px]">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Tổng giá trị Exit</span>
                <span>{formatCurrency(report.waterfall.grossExitValue)}</span>
              </div>
              {report.waterfall.debtRepayment > 0 && (
                <div className="flex justify-between text-rose-600 dark:text-rose-300">
                  <span>- Trả nợ Convertible Note</span>
                  <span>-{formatCurrency(report.waterfall.debtRepayment)}</span>
                </div>
              )}
              {report.waterfall.investorPreferencePayout > 0 && (
                <div className="flex justify-between text-amber-700 dark:text-amber-300">
                  <span>- Ưu tiên Nhà đầu tư (Liq. Pref)</span>
                  <span>
                    -{formatCurrency(report.waterfall.investorPreferencePayout)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-1 font-semibold text-emerald-700 dark:text-emerald-300">
                <span>Founder thực nhận ({report.waterfall.founderEquityPct}%)</span>
                <span>{formatCurrency(report.waterfall.founderPayout)}</span>
              </div>
            </div>
          </div>
        )}

        <div
          className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
          aria-live="polite"
        >
          {syncStatus === 'saving' && (
            <div className="flex items-center gap-2 text-[var(--text-secondary)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600 dark:text-sky-400" />
              <span>Đang lưu kết quả &amp; nhật ký quyết định lên Supabase...</span>
            </div>
          )}
          {syncStatus === 'saved' && (
            <div className="flex items-center justify-between gap-2 text-emerald-700 dark:text-emerald-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đã lưu vào Bảng xếp hạng &amp; phân tích dữ liệu.
              </span>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="inline-flex items-center gap-1 font-medium underline hover:opacity-80"
              >
                <Trophy className="h-3 w-3" />
                Xem BXH
              </button>
            </div>
          )}
          {syncStatus === 'not_configured' && (
            <div className="flex items-center gap-2 text-[var(--text-muted)]">
              <CloudOff className="h-3.5 w-3.5 shrink-0" />
              <span>
                Chưa cấu hình Supabase (.env) — kết quả chỉ hiển thị cục bộ.
              </span>
            </div>
          )}
          {syncStatus === 'error' && (
            <div className="flex items-center justify-between gap-2 text-rose-700 dark:text-rose-300">
              <span
                className="truncate"
                title={syncError ?? 'Không xác định'}
              >
                Lỗi đồng bộ Supabase: {syncError ?? 'Không xác định'}
              </span>
              <button
                type="button"
                onClick={onRetrySync}
                className="shrink-0 font-medium underline hover:opacity-80"
              >
                Thử lại
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <Trophy className="h-4 w-4 text-amber-500 dark:text-amber-400" aria-hidden="true" />
            <span>Bảng xếp hạng</span>
          </button>
          <button
            ref={restartRef}
            type="button"
            onClick={onRestart}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Khởi nghiệp lại</span>
          </button>
        </div>
      </div>
    </div>
  );
}
