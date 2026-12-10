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
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fundraising-modal-title"
    >
      <div className="my-auto w-full max-w-2xl rounded-xl border border-emerald-500/40 bg-slate-900 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-400">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="fundraising-modal-title"
                className="text-base font-semibold text-zinc-50 sm:text-lg"
              >
                Chọn Điều khoản Gọi vốn (Term Sheet)
              </h2>
              <p className="text-xs text-slate-400">
                Định giá hiện tại: {formatCurrency(game.valuation)} · Cổ phần Founder: {game.equity}%
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng Term Sheet"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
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
                    ? 'border-emerald-400 bg-emerald-500/10'
                    : isRisky
                      ? 'border-amber-500/35 bg-slate-950/90 hover:border-amber-400'
                      : 'border-slate-700 bg-slate-950/90 hover:border-emerald-500/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-100">
                      {offer.title}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                        offer.type === 'aggressive_2x'
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                          : offer.type === 'convertible_note'
                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                            : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {offer.badge}
                    </span>
                  </div>
                  {isSelected && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  )}
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {offer.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px]">
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                    +{formatCurrency(offer.cashGain)} Tiền mặt
                  </span>
                  <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-zinc-200">
                    -{offer.equityDilution}% Cổ phần
                  </span>
                  <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-amber-300">
                    +{formatCurrency(offer.baseBurnIncrease)} Burn nền
                  </span>
                  {offer.liquidationPreferenceMultiple > 0 && (
                    <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-cyan-300">
                      {offer.liquidationPreferenceMultiple}x Liq. Pref
                    </span>
                  )}
                  {offer.convertibleDebt > 0 && (
                    <span className="rounded border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-rose-300">
                      Nợ Exit: {formatCurrency(offer.convertibleDebt)}
                    </span>
                  )}
                </div>

                {offer.riskWarning && (
                  <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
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
