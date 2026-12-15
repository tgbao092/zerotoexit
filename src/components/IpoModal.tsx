import { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Shield,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { getIpoCriteria } from '../engine/difficulty';
import {
  computeIpoAccounting,
  formatCurrency,
  generateStockTicker,
  IPO_DEFAULT_PRIMARY_PCT,
  previewActiveIpo,
} from '../engine/simulation';
import type {
  DifficultyLevel,
  GamePhase,
  GameState,
  IpoOfferingOptions,
  IpoStrategy,
} from '../engine/types';

type OfferingPreset = 'primary_only' | 'mixed' | 'secondary_only';

interface IpoModalProps {
  companyName: string;
  valuation: number;
  productScore: number;
  equity: number;
  canIpo: boolean;
  quarter: number;
  revenue: number;
  lastQuarterBurn: number;
  morale?: number;
  techDebt?: number;
  difficulty?: DifficultyLevel;
  phase: GamePhase;
  isMultiplayer?: boolean;
  gameState?: GameState;
  onExecuteIpo: (
    strategy: IpoStrategy,
    continueEndless: boolean,
    offering?: IpoOfferingOptions,
  ) => void;
  onClose: () => void;
}

export function IpoModal({
  companyName,
  valuation,
  productScore,
  equity,
  canIpo,
  quarter,
  revenue,
  lastQuarterBurn,
  morale = 80,
  techDebt = 0,
  difficulty = 'standard',
  phase,
  isMultiplayer = false,
  gameState,
  onExecuteIpo,
  onClose,
}: IpoModalProps) {
  const [strategy, setStrategy] = useState<IpoStrategy>('conservative');
  const [offeringPreset, setOfferingPreset] =
    useState<OfferingPreset>('primary_only');
  const [continueEndless, setContinueEndless] = useState(false);

  const buildOffering = (
    targetStrategy: IpoStrategy,
    preset: OfferingPreset,
  ): IpoOfferingOptions | undefined => {
    if (preset === 'primary_only') return undefined;
    if (preset === 'mixed') {
      return {
        primaryPct: IPO_DEFAULT_PRIMARY_PCT[targetStrategy],
        secondarySalePct: 20,
      };
    }
    return {
      primaryPct: 0,
      secondarySalePct: 20,
    };
  };

  const previewFor = (targetStrategy: IpoStrategy) => {
    const opt = buildOffering(targetStrategy, offeringPreset);
    return gameState
      ? previewActiveIpo(gameState, targetStrategy, opt)
      : computeIpoAccounting({
          preMoneyValuation: valuation,
          companyCashBefore: 0,
          founderCashBefore: 0,
          preFounderEquityPct: equity,
          strategy: targetStrategy,
          offering: opt,
        });
  };

  const conservativePreview = previewFor('conservative');
  const ambitiousPreview = previewFor('ambitious');
  const activePreview =
    strategy === 'ambitious' ? ambitiousPreview : conservativePreview;
  const activeOffering = buildOffering(strategy, offeringPreset);

  const ticker = generateStockTicker(companyName);
  const { criteria } = getIpoCriteria({
    difficulty,
    revenue,
    valuation,
    productScore,
    lastQuarterBurn,
    quarter,
    equity,
    morale,
    techDebt,
  });
  const metCount = criteria.filter((c) => c.met).length;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ipo-modal-title"
    >
      <div className="my-auto w-full max-w-lg rounded-xl border border-amber-300 bg-[var(--bg-surface)] p-6 shadow-xl dark:border-amber-400/50 dark:shadow-[0_0_36px_rgba(234,179,8,0.14)]">
        <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 font-mono text-[10px] uppercase tracking-widest text-amber-700 dark:text-amber-300/80">
          <span>Hồ sơ Niêm yết Đại chúng · S-1 Prospectus</span>
          <span>{ticker}</span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="ipo-modal-title"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  Đăng ký Niêm yết (Active IPO)
                </h2>
                <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300">
                  {ticker}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                Định giá hiện tại: {formatCurrency(valuation)} · Cổ phần: {equity}%
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại IPO"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-primary)]">
              Checklist Điều kiện Niêm yết
            </span>
            <span
              className={`font-mono tabular-nums font-semibold ${
                canIpo
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              {metCount}/{criteria.length} đạt
            </span>
          </div>
          <ul className="space-y-1.5 text-xs">
            {criteria.map((c) => (
              <li
                key={c.label}
                className="flex items-center justify-between gap-2"
              >
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    c.met
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {c.met ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{c.label}</span>
                </span>
                <span className="shrink-0 font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
                  {c.currentText}
                </span>
              </li>
            ))}
          </ul>
          {!canIpo && (
            <p className="mt-2.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              {phase !== 'planning' && metCount === criteria.length
                ? `Đã đạt đủ ${criteria.length}/${criteria.length} tiêu chí! Hãy xử lý xong sự kiện hiện tại để đăng ký niêm yết.`
                : 'Startup chưa đủ chuẩn niêm yết. Hãy hoàn thành các tiêu chí còn thiếu ở trên để mở khóa nút rung chuông IPO.'}
            </p>
          )}
        </div>

        <div className="mt-5 space-y-2.5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            1. Chọn chiến lược Roadshow niêm yết
          </div>

          <button
            type="button"
            aria-pressed={strategy === 'conservative'}
            onClick={() => setStrategy('conservative')}
            className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
              strategy === 'conservative'
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                <Shield className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                Định giá thận trọng (Conservative)
              </span>
              <span className="font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-300">
                +{formatCurrency(conservativePreview.netPrimaryProceeds)} quỹ công ty
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Phát hành mới {conservativePreview.primaryPct}% cổ phần, cộng +0.8x bội số định giá an toàn.
            </p>
          </button>

          <button
            type="button"
            aria-pressed={strategy === 'ambitious'}
            onClick={() => setStrategy('ambitious')}
            className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
              strategy === 'ambitious'
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                <TrendingUp className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Định giá tham vọng (Ambitious)
              </span>
              <span className="font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-300">
                +{formatCurrency(ambitiousPreview.netPrimaryProceeds)} quỹ công ty
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Phát hành mới {ambitiousPreview.primaryPct}% cổ phần. Nếu SP &gt;= 80 (hiện tại: {productScore}) sẽ tăng +1.8x định giá; dưới 80 bị điều chỉnh -0.4x!
            </p>
          </button>
        </div>

        <div className="mt-4 space-y-2">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            2. Cơ cấu chào bán (Primary vào quỹ công ty · Secondary cho Founder)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                {
                  id: 'primary_only' as const,
                  title: 'Chỉ Primary',
                  desc: '100% tiền vào công ty · Founder bán 0%',
                },
                {
                  id: 'mixed' as const,
                  title: 'Hỗn hợp (Mixed)',
                  desc: 'Phát hành mới + Founder bán 20%',
                },
                {
                  id: 'secondary_only' as const,
                  title: 'Chỉ Secondary',
                  desc: '0% phát hành mới · Founder bán 20%',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={offeringPreset === opt.id}
                onClick={() => setOfferingPreset(opt.id)}
                className={`rounded-lg border p-2.5 text-left text-xs transition-colors ${
                  offeringPreset === opt.id
                    ? 'border-emerald-500 bg-emerald-50/70 text-[var(--text-primary)] dark:bg-emerald-500/10'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="font-semibold">{opt.title}</div>
                <div className="mt-0.5 text-[11px] opacity-80">{opt.desc}</div>
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[11px] space-y-1 font-mono tabular-nums">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Vốn hóa sau IPO (Market Cap — không phải tiền mặt)</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {formatCurrency(activePreview.postMoneyValuation)}
              </span>
            </div>
            <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
              <span>Tiền ròng vào quỹ công ty (Primary sau phí {Math.round(activePreview.underwritingFeeRate * 100)}%)</span>
              <span>+{formatCurrency(activePreview.netPrimaryProceeds)}</span>
            </div>
            <div className="flex justify-between text-sky-700 dark:text-sky-300">
              <span>Tiền mặt Founder thực nhận (Secondary sau phí {Math.round(activePreview.underwritingFeeRate * 100)}%)</span>
              <span>{formatCurrency(activePreview.netSecondaryProceeds)}</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Giá trị cổ phần Founder giữ lại (Equity)</span>
              <span>{formatCurrency(activePreview.founderRetainedEquityValue)}</span>
            </div>
            <div className="flex justify-between border-t border-[var(--border-subtle)] pt-1 text-[var(--text-muted)]">
              <span>Cap Table sau IPO (100%)</span>
              <span>
                Founder {activePreview.capTable.founderPct}% · NĐT {activePreview.capTable.investorPct}% · Đại chúng {activePreview.capTable.publicPct}%
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            3. Quyết định sau khi rung chuông IPO
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={!continueEndless}
              onClick={() => setContinueEndless(false)}
              className={`rounded-lg border p-3 text-left text-xs transition-colors ${
                !continueEndless
                  ? 'border-emerald-500 bg-emerald-50/70 text-[var(--text-primary)] dark:bg-emerald-500/10'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="font-semibold">Chốt lời kết thúc ván</div>
              <div className="mt-0.5 text-[11px] opacity-80">
                Ghi nhận thành tích IPO lên Bảng xếp hạng ngay.
              </div>
            </button>
            <button
              type="button"
              disabled={isMultiplayer}
              aria-pressed={continueEndless && !isMultiplayer}
              onClick={() => {
                if (!isMultiplayer) setContinueEndless(true);
              }}
              className={`rounded-lg border p-3 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                continueEndless && !isMultiplayer
                  ? 'border-cyan-500 bg-cyan-50/70 text-[var(--text-primary)] dark:bg-cyan-500/10'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="font-semibold">Tiếp tục hậu IPO</div>
              <div className="mt-0.5 text-[11px] opacity-80">
                {isMultiplayer
                  ? 'Không khả dụng khi đang đua trong phòng Multiplayer.'
                  : 'Chuyển sang chế độ Vô tận (Endless) để bành trướng!'}
              </div>
            </button>
          </div>
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] ${
              !canIpo ? 'flex-1' : ''
            }`}
          >
            {canIpo ? 'Hủy' : 'Đóng'}
          </button>
          {canIpo && (
            <button
              type="button"
              onClick={() =>
                onExecuteIpo(strategy, continueEndless, activeOffering)
              }
              className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              Rung chuông Niêm yết ({ticker})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
