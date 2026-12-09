import { ArrowRight, Check, Lock } from 'lucide-react';
import { formatCurrency } from '../engine/simulation';
import type { ActionAvailability, ActionId } from '../engine/types';

interface ActionDeckProps {
  quarter: number;
  actions: ActionAvailability[];
  selectedActions: ActionId[];
  disabled: boolean;
  onToggleAction: (id: ActionId) => void;
  onSubmitQuarter: () => void;
}

export function ActionDeck({
  quarter,
  actions,
  selectedActions,
  disabled,
  onToggleAction,
  onSubmitQuarter,
}: ActionDeckProps) {
  const canSubmit = selectedActions.length === 2 && !disabled;

  return (
    <section
      className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 sm:p-5"
      aria-label="Quyết định chiến thuật trong quý"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Quyết định Quý {quarter}
          </h2>
          <p className="text-xs text-zinc-400">
            Chọn đúng 2 quyết định hành động chính trước khi đối mặt sự kiện thị trường.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className="tabular-nums rounded-md border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300"
            aria-live="polite"
          >
            Đã chọn {selectedActions.length}/2 quyết định
          </span>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={onSubmitQuarter}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            <span>Chốt 2 quyết định Quý {quarter}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {actions.map(({ definition, available, reason, dynamicCost, dynamicTags }) => {
          const isSelected = selectedActions.includes(definition.id);
          const isLocked = !available;
          const isMaxReached = !isSelected && selectedActions.length >= 2;
          const isButtonDisabled = disabled || isLocked || isMaxReached;

          return (
            <button
              key={definition.id}
              type="button"
              aria-pressed={isSelected}
              disabled={isButtonDisabled}
              onClick={() => onToggleAction(definition.id)}
              className={`group flex flex-col justify-between rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${
                isSelected
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : isLocked
                    ? 'cursor-not-allowed border-zinc-800/80 bg-zinc-950/60 opacity-65'
                    : isMaxReached
                      ? 'cursor-not-allowed border-zinc-800 bg-zinc-950 opacity-60'
                      : 'border-zinc-800 bg-zinc-950 hover:border-zinc-600 hover:bg-zinc-900'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-100">
                      {definition.title}
                    </h3>
                    <div className="text-[11px] text-zinc-500">
                      {definition.subtitle}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {dynamicCost > 0 && (
                      <span className="tabular-nums rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                        -{formatCurrency(dynamicCost)}
                      </span>
                    )}
                    {isSelected && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-zinc-950">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                    {isLocked && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-800 text-zinc-400">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-zinc-400">
                  {definition.description}
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-zinc-800/80">
                {isLocked && reason ? (
                  <p className="text-[11px] font-medium text-amber-400">
                    Khóa: {reason}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {dynamicTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
