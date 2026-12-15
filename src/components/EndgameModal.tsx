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
import { analyzePostgameDecisions } from '../engine/postgameAnalysis';
import { formatCurrency } from '../engine/simulation';
import type {
  DifficultyLevel,
  EndgameReport,
  FundingRoundRecord,
  QuarterSnapshot,
} from '../engine/types';
import {
  formatPlaytestSummaryJson,
  getFundingObligations,
  type PlaytestRunSummary,
} from '../services/playtestLog';

export type SyncStatus =
  | 'idle'
  | 'saving'
  | 'saved'
  | 'not_configured'
  | 'unsigned'
  | 'error';

interface EndgameModalProps {
  report: EndgameReport;
  equity: number;
  difficulty?: DifficultyLevel;
  cash?: number;
  morale?: number;
  burnRate?: number;
  fundingRounds?: FundingRoundRecord[];
  history?: QuarterSnapshot[];
  playtestSummary?: PlaytestRunSummary | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  onRetrySync: () => void;
  onOpenLeaderboard: () => void;
  onRestart: () => void;
}

interface OutcomeDetails {
  stageLabel: string;
  headline: string;
  causeExplanation: string;
}

export function getOutcomeDetails(report: EndgameReport): OutcomeDetails {
  if (report.victory) {
    if (report.exitTier === 'ipo') {
      return {
        stageLabel: `Niêm yết thành công tại Quý ${report.quartersSurvived}`,
        headline: report.exitTitle ?? 'IPO — Niêm yết đại chúng thành công',
        causeExplanation: report.ipoSummary
          ? 'IPO chủ động (tách biệt khỏi M&A Exit Waterfall): tiền phát hành mới (Primary sau phí) đi vào quỹ công ty, còn tiền mặt Founder chỉ tính từ phần bán cổ phần thứ cấp (Secondary sau phí); vốn hóa cổ phần giữ lại là Market Cap, không phải tiền mặt.'
          : 'Startup đạt chuẩn IPO tự động cuối 16 quý (Standard: Định giá ≥ $16.00M, DT quý ≥ $450K; Hard: Định giá ≥ $20.00M, DT quý ≥ $550K, Founder ≥ $4.00M) — nhánh tự động cuối trận hiện phân bổ qua Exit Waterfall.',
      };
    }
    if (report.exitTier === 'acquisition') {
      return {
        stageLabel: `Thoái vốn M&A tại Quý ${report.quartersSurvived}`,
        headline: report.exitTitle ?? 'M&A — Thương vụ bán lại giá trị cao',
        causeExplanation: report.isForcedExit
          ? 'Bạn đã chấp nhận đề nghị thâu tóm giữa trận; đúng giá deal được phân bổ qua Exit Waterfall (độc lập với ngưỡng M&A tự động cuối 16 quý).'
          : 'Công ty đạt chuẩn M&A khi hoàn thành 16 quý (Standard: Định giá ≥ $5.50M; Hard: Định giá ≥ $7.50M và Founder thực nhận ≥ $1.50M sau Exit Waterfall).',
      };
    }
    return {
      stageLabel: `Hoàn thành ${report.quartersSurvived} Quý — Phá đảo`,
      headline: report.exitTitle ?? 'SME — Công ty vừa và nhỏ bền vững',
      causeExplanation:
        'Bạn giữ công ty trụ vững hết 16 quý với phần Founder thực nhận > $0, nhưng định giá chưa đạt ngưỡng M&A hoặc IPO (Standard không bắt buộc Doanh thu ≥ Burn; chế độ Hard yêu cầu Doanh thu ≥ Burn để nhận SME).',
    };
  }

  if (report.failureReason === 'bankruptcy') {
    return {
      stageLabel: `Thất bại tại Quý ${report.quartersSurvived}`,
      headline: 'Phá sản — Cạn kiệt tiền mặt',
      causeExplanation:
        'Tiền mặt cuối quý về ≤ $0 do Burn Rate vượt quá Doanh thu + Tiền dự trữ (Runway cạn kiệt).',
    };
  }
  if (report.failureReason === 'unprofitable_exit') {
    return {
      stageLabel: `Thất bại tại Quý ${report.quartersSurvived} (Hard)`,
      headline: 'Chưa tự chủ dòng tiền — Không đạt chuẩn Exit Hard',
      causeExplanation:
        'Công ty trụ hết 16 quý nhưng Doanh thu cuối quý vẫn thấp hơn Burn Rate và chưa đạt chuẩn M&A/IPO. Chế độ Hard không cấp kết cục SME khi vẫn còn đốt tiền.',
    };
  }
  if (report.failureReason === 'waterfall_wipeout') {
    return {
      stageLabel: `Thất bại tại Quý ${report.quartersSurvived}`,
      headline: 'Thoái vốn trắng tay — Bẫy Liquidation Preference / Nợ',
      causeExplanation:
        'Công ty vẫn có giá trị Exit, nhưng sau khi trả nợ Convertible Note rồi so sánh Ưu tiên thanh lý (Liq. Pref) với phần pro-rata của nhà đầu tư (chỉ áp dụng phương án lớn hơn), toàn bộ giá trị đã bị trừ hết nên Founder nhận $0.',
    };
  }
  return {
    stageLabel: `Thất bại tại Quý ${report.quartersSurvived}`,
    headline: 'Tan rã — Đội ngũ kiệt sức',
    causeExplanation:
      'Chỉ số Tinh thần (Morale) duy trì ≤ 0/100 trong 4 quý liên tiếp (hồi phục trên 0 sẽ reset chuỗi; cảnh báo Morale thấp < 50 hoặc < 25 chỉ giảm hiệu suất, không phải Burnout).',
  };
}

export function EndgameModal({
  report,
  equity,
  difficulty = 'standard',
  cash,
  morale,
  burnRate,
  fundingRounds = [],
  history = [],
  playtestSummary = null,
  syncStatus,
  syncError,
  onRetrySync,
  onOpenLeaderboard,
  onRestart,
}: EndgameModalProps) {
  const restartRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  const [copiedPlaytest, setCopiedPlaytest] = useState(false);

  useEffect(() => {
    restartRef.current?.focus();
  }, []);

  const isVictory = report.victory;
  const outcome = getOutcomeDetails(report);
  const keyDecisions = analyzePostgameDecisions(history, report);
  const { convertibleDebt, liquidationPrefClaim } =
    getFundingObligations(fundingRounds);
  const totalExitObligations = convertibleDebt + liquidationPrefClaim;

  const handleCopySummary = async () => {
    const text = isVictory
      ? report.ipoSummary
        ? `Zero-to-Exit | ${outcome.headline} | Trụ vững ${report.quartersSurvived} quý | Vốn hóa: ${formatCurrency(report.valuation)} | Tiền mặt Founder (Secondary): ${formatCurrency(report.founderPayout)} | Cổ phần giữ lại: ${report.ipoSummary.capTable.founderPct}% (${formatCurrency(report.ipoSummary.founderRetainedEquityValue)})`
        : `Zero-to-Exit | ${outcome.headline} | Trụ vững ${report.quartersSurvived} quý | Định giá: ${formatCurrency(report.valuation)} | Cổ phần: ${equity}% (${formatCurrency(report.founderPayout)})`
      : `Zero-to-Exit | ${outcome.headline} tại Quý ${report.quartersSurvived} | Doanh thu cuối: ${formatCurrency(report.finalRevenue)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyPlaytest = async () => {
    if (!playtestSummary) return;
    try {
      await navigator.clipboard.writeText(
        formatPlaytestSummaryJson(playtestSummary),
      );
      setCopiedPlaytest(true);
      setTimeout(() => setCopiedPlaytest(false), 1800);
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
        className={`my-auto w-full max-w-2xl rounded-xl border bg-[var(--bg-surface)] p-6 shadow-xl dark:shadow-none ${
          isVictory
            ? 'border-emerald-300 dark:border-emerald-500/45 dark:shadow-[0_0_36px_rgba(16,185,129,0.14)]'
            : 'border-rose-300 dark:border-rose-500/40'
        }`}
      >
        <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5 text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5">
            <span>Zero-to-Exit · Chứng nhận kết quả</span>
            <span
              className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold tracking-wider ${
                difficulty === 'hard'
                  ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
              }`}
            >
              {difficulty === 'hard' ? 'Hard' : 'Standard'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {playtestSummary && (
              <button
                type="button"
                onClick={() => void handleCopyPlaytest()}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                {copiedPlaytest ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Đã chép log</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Sao chép log playtest</span>
                  </>
                )}
              </button>
            )}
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
              {outcome.stageLabel}
            </div>
            <h2
              id="endgame-modal-title"
              className="text-lg font-semibold text-[var(--text-primary)]"
            >
              {outcome.headline}
            </h2>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          {isVictory ? report.exitSummary : report.failureSummary}
        </p>

        <div
          className={`mt-2.5 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
            isVictory
              ? 'border-emerald-200/80 bg-emerald-50/60 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/5 dark:text-emerald-200'
              : 'border-rose-200/80 bg-rose-50/70 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
          }`}
        >
          <span className="font-semibold">Nguyên nhân kết cục: </span>
          <span>{outcome.causeExplanation}</span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
          {isVictory ? (
            <>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  {report.ipoSummary
                    ? 'Vốn hóa sau IPO (Market Cap)'
                    : report.exitTier === 'acquisition'
                      ? 'Giá trị thương vụ M&A'
                      : 'Định giá công ty'}
                </div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(report.valuation)}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  {report.ipoSummary
                    ? 'Tiền mặt Founder (Secondary)'
                    : `Founder thực nhận (${equity}%)`}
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
              {burnRate !== undefined && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    Burn Rate cuối quý
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                    {formatCurrency(burnRate)}
                  </div>
                </div>
              )}
              {cash !== undefined && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    Tiền mặt cuối quý
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                    {formatCurrency(cash)}
                  </div>
                </div>
              )}
              {morale !== undefined && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    Tinh thần cuối quý
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                    {morale}/100
                  </div>
                </div>
              )}
              {totalExitObligations > 0 && (
                <div className="col-span-2 border-t border-[var(--border-subtle)] pt-2">
                  <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    Cổ phần &amp; Nghĩa vụ Exit tích lũy
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-xs font-medium text-amber-700 dark:text-amber-300">
                    Cổ phần Founder {equity}% · Nợ/Liq. Pref: {formatCurrency(totalExitObligations)}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {report.ipoSummary && (
          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs">
            <div className="font-semibold text-[var(--text-primary)]">
              Kế toán IPO (Primary / Secondary &amp; Cap Table)
            </div>
            <p className="mb-2 mt-0.5 text-[11px] text-[var(--text-muted)]">
              Tiền Primary vào quỹ công ty; tiền Secondary về túi Founder; vốn hóa cổ phần giữ lại là tài sản cổ phiếu (không phải tiền mặt).
            </p>
            <div className="space-y-1 font-mono tabular-nums text-[11px]">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Vốn hóa Pre-money → Post-money</span>
                <span>
                  {formatCurrency(report.ipoSummary.preMoneyValuation)} →{' '}
                  {formatCurrency(report.ipoSummary.postMoneyValuation)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                <span>+ Tiền ròng vào quỹ công ty (Primary)</span>
                <span>+{formatCurrency(report.ipoSummary.netPrimaryProceeds)}</span>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Quỹ tiền mặt công ty sau IPO</span>
                <span>{formatCurrency(report.ipoSummary.companyCashAfter)}</span>
              </div>
              <div className="flex justify-between text-sky-700 dark:text-sky-300">
                <span>Tiền mặt Founder thực nhận (Secondary)</span>
                <span>{formatCurrency(report.ipoSummary.netSecondaryProceeds)}</span>
              </div>
              <div className="flex justify-between text-rose-600 dark:text-rose-300">
                <span>- Phí bảo lãnh phát hành ({Math.round(report.ipoSummary.underwritingFeeRate * 100)}%)</span>
                <span>-{formatCurrency(report.ipoSummary.totalUnderwritingFee)}</span>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>
                  Cổ phần Founder giữ lại ({report.ipoSummary.capTable.founderPct}%, Equity)
                </span>
                <span>
                  {formatCurrency(report.ipoSummary.founderRetainedEquityValue)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-1 text-[var(--text-muted)]">
                <span>Cap Table (100%)</span>
                <span>
                  Founder {report.ipoSummary.capTable.founderPct}% · NĐT{' '}
                  {report.ipoSummary.capTable.investorPct}% · Đại chúng{' '}
                  {report.ipoSummary.capTable.publicPct}%
                </span>
              </div>
            </div>
          </div>
        )}

        {report.waterfall &&
          (report.victory || report.failureReason === 'waterfall_wipeout') && (
          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs">
            <div className="font-semibold text-[var(--text-primary)]">
              Bảng phân bổ tiền Exit (Exit Waterfall)
            </div>
            <p className="mb-2 mt-0.5 text-[11px] text-[var(--text-muted)]">
              Thứ tự chi trả: 1) Trả nợ Convertible Note → 2) So sánh Liq. Pref với phần pro-rata của NĐT, chỉ áp dụng phương án lớn hơn → 3) Chia phần còn lại cho Founder.
            </p>
            <div className="space-y-1 font-mono tabular-nums text-[11px]">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>
                  {report.exitTier === 'acquisition'
                    ? 'Giá thương vụ M&A (Deal)'
                    : 'Tổng giá trị Exit'}
                </span>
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
              {(report.waterfall.debtRepayment > 0 ||
                report.waterfall.investorPreferencePayout > 0) && (
                <div className="flex justify-between text-[var(--text-secondary)]">
                  <span>Phần còn lại chia cổ đông thường</span>
                  <span>
                    {formatCurrency(report.waterfall.remainingCommonPool)}
                  </span>
                </div>
              )}
              <div
                className={`flex justify-between border-t border-[var(--border-subtle)] pt-1 font-semibold ${
                  report.waterfall.founderPayout > 0
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-rose-600 dark:text-rose-300'
                }`}
              >
                <span>Founder thực nhận ({report.waterfall.founderEquityPct}%)</span>
                <span>{formatCurrency(report.waterfall.founderPayout)}</span>
              </div>
            </div>
          </div>
        )}

        {keyDecisions.length > 0 && (
          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">
                Phân tích sau ván · Quyết định bước ngoặt (Runway &amp; Tinh thần)
              </span>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                {keyDecisions.length} điểm xoay
              </span>
            </div>
            <div className="mt-2.5 space-y-2">
              {keyDecisions.map((d) => {
                const badgeClass =
                  d.tone === 'positive'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : d.tone === 'negative'
                      ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300';
                return (
                  <div
                    key={d.quarter}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badgeClass}`}
                        >
                          Q{d.quarter}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {d.headline}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums text-[10px] text-[var(--text-secondary)]">
                        <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5">
                          Runway: {d.runwaySummary}
                        </span>
                        <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5">
                          Tinh thần: {d.moraleSummary}
                        </span>
                      </div>
                    </div>
                    <div className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                      <span className="font-medium text-[var(--text-primary)]">Hành động: </span>
                      <span>
                        {d.actionLabels.length > 0 ? d.actionLabels.join(' + ') : 'Không có'}
                      </span>
                      <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                      <span className="font-medium text-[var(--text-primary)]">Sự kiện: </span>
                      <span>{d.eventChoiceLabel}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {d.takeaway}
                    </p>
                  </div>
                );
              })}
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
          {syncStatus === 'unsigned' && (
            <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300">
              <CloudOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div className="space-y-0.5 leading-relaxed">
                <div>
                  Ván chơi chưa có chữ ký seed từ server — kết quả chỉ lưu cục bộ và không thể ghi lên Bảng xếp hạng toàn cục.
                </div>
                {syncError ? (
                  <div className="text-[11px] opacity-90">
                    Chi tiết: {syncError}
                  </div>
                ) : null}
                <div className="text-[11px] opacity-90">
                  Hãy bấm Khởi nghiệp lại để tạo ván mới có chữ ký seed hợp lệ.
                </div>
              </div>
            </div>
          )}
          {syncStatus === 'error' && (
            <div className="flex items-start justify-between gap-2 text-rose-700 dark:text-rose-300">
              <span className="break-words leading-relaxed">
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
