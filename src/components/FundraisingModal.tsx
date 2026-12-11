import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Landmark, ShieldAlert, X } from 'lucide-react';
import { getTermSheetOffers } from '../engine/constants';
import { formatCurrency } from '../engine/simulation';
import type { GameState, TermSheetType } from '../engine/types';

interface FundraisingModalProps {
  game: GameState;
  selectedTermSheet: TermSheetType;
  onSelectTermSheet: (type: TermSheetType) => void;
  onClose: () => void;
}

export function FundraisingModal({
  game,
  selectedTermSheet,
  onSelectTermSheet,
  onClose,
}: FundraisingModalProps) {
  const offers = getTermSheetOffers(game, game.fundingRound);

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
      aria-labelledby="fundraising-modal-title"
    >
      <div className="my-auto w-full max-w-2xl rounded-xl border border-emerald-300 bg-[var(--bg-surface)] p-5 shadow-xl dark:border-emerald-500/40 dark:shadow-none sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-400">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="fundraising-modal-title"
                className="text-base font-semibold text-[var(--text-primary)] sm:text-lg"
              >
                Chọn Điều khoản Gọi vốn (Term Sheet)
              </h2>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                Định giá hiện tại: {formatCurrency(game.valuation)} · Cổ phần Founder: {game.equity}%
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng Term Sheet"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          <div>
            <strong className="text-[var(--text-primary)]">Liq. Pref (Ưu tiên thanh lý):</strong>{' '}
            Khi Exit, nhà đầu tư được nhận trước <code className="text-[var(--text-primary)]">1x–2x</code> vốn đã rót (nếu cao hơn tỷ lệ cổ phần) trước khi chia cho Founder.
          </div>
          <div className="mt-1">
            <strong className="text-[var(--text-primary)]">Convertible Note (Nợ chuyển đổi):</strong>{' '}
            Khoản nợ cố định bị trừ đầu tiên khỏi giá trị Exit trước mọi cổ đông.
          </div>
        </div>

        <div className="mt-3 space-y-3">
          {offers.map((offer) => {
            const isSelected = selectedTermSheet === offer.type;
            const isRisky = offer.type !== 'clean_standard';

            return (
              <button
                key={offer.type}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectTermSheet(offer.type)}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-400 dark:bg-emerald-500/10'
                    : isRisky
                      ? 'border-amber-200 bg-[var(--bg-subtle)] hover:border-amber-400 dark:border-amber-500/35 dark:hover:border-amber-400'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-emerald-500/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {offer.title}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                        offer.type === 'aggressive_2x'
                          ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                          : offer.type === 'convertible_note'
                            ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                      }`}
                    >
                      {offer.badge}
                    </span>
                  </div>
                  {isSelected && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  )}
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {offer.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-2 font-mono tabular-nums text-[11px]">
                  <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    +{formatCurrency(offer.cashGain)} Tiền mặt
                  </span>
                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--text-primary)]">
                    -{offer.equityDilution}% Cổ phần
                  </span>
                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-amber-700 dark:text-amber-300">
                    +{formatCurrency(offer.baseBurnIncrease)} Burn nền
                  </span>
                  {offer.liquidationPreferenceMultiple > 0 && (
                    <span className="rounded border border-cyan-200 bg-cyan-50 px-2 py-0.5 text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300">
                      {offer.liquidationPreferenceMultiple}x Liq. Pref
                    </span>
                  )}
                  {offer.convertibleDebt > 0 && (
                    <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                      Nợ Exit: {formatCurrency(offer.convertibleDebt)}
                    </span>
                  )}
                </div>

                {offer.riskWarning && (
                  <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    {offer.type === 'aggressive_2x' ? (
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{offer.riskWarning}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
