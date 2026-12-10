import { useEffect } from 'react';
import {
  ArrowRight,
  Check,
  Dices,
  Flame,
  Lock,
  Sparkles,
} from 'lucide-react';
import { FUNDING_ROUNDS } from '../engine/constants';
import { formatCurrency } from '../engine/simulation';
import type { ActionAvailability, ActionId, IndustryId } from '../engine/types';

interface ActionDeckProps {
  quarter: number;
  industry: IndustryId;
  fundingRound: number;
  baseBurnRate: number;
  actions: ActionAvailability[];
  selectedActions: ActionId[];
  disabled: boolean;
  keyboardEnabled: boolean;
  onToggleAction: (id: ActionId) => void;
  onSubmitQuarter: () => void;
}

const INDUSTRY_SELECTED_STYLES: Record<IndustryId, string> = {
  saas_ai:
    'border-cyan-500 bg-cyan-50/90 shadow-sm shadow-cyan-500/15 dark:border-cyan-400 dark:bg-cyan-500/10 dark:shadow-[0_0_20px_rgba(34,211,238,0.16)]',
  fintech:
    'border-emerald-500 bg-emerald-50/90 shadow-sm shadow-emerald-500/15 dark:border-emerald-400 dark:bg-emerald-500/10 dark:shadow-[0_0_20px_rgba(16,185,129,0.16)]',
  commerce:
    'border-amber-500 bg-amber-50/90 shadow-sm shadow-amber-500/15 dark:border-amber-400 dark:bg-amber-500/10 dark:shadow-[0_0_20px_rgba(245,158,11,0.16)]',
  edtech_health:
    'border-sky-500 bg-sky-50/90 shadow-sm shadow-sky-500/15 dark:border-sky-400 dark:bg-sky-500/10 dark:shadow-[0_0_20px_rgba(56,189,248,0.16)]',
};

function computeForecast(
  selectedActions: ActionId[],
  actions: ActionAvailability[],
  fundingRound: number,
  baseBurnRate: number,
) {
  let upfrontCost = 0;
  let baseBurnDelta = 0;
  let productDelta = 0;
  let moraleDelta = 0;
  let fundraiseCashGain = 0;
  let savingsCashGain = 0;
  let equityDelta = 0;
  let hasGamble = false;

  for (const id of selectedActions) {
    const item = actions.find((a) => a.definition.id === id);
    upfrontCost += item?.dynamicCost ?? 0;
    if (item?.effectiveGamble) hasGamble = true;

    switch (id) {
      case 'product_sprint':
        productDelta += 10;
        baseBurnDelta += 2_000;
        moraleDelta -= 4;
        break;
      case 'growth_campaign':
        moraleDelta -= 2;
        break;
      case 'ops_optimization':
        baseBurnDelta -= Math.round(baseBurnRate * 0.15);
        moraleDelta -= 3;
        break;
      case 'team_culture':
        moraleDelta += 14;
        productDelta += 2;
        break;
      case 'b2b_sales':
        moraleDelta -= 3;
        break;
      case 'competitive_strike':
        moraleDelta -= 5;
        break;
      case 'all_in_ai_pivot':
        baseBurnDelta += 8_000;
        break;
      case 'predatory_pricing':
        moraleDelta -= 4;
        break;
      case 'hardcore_layoffs':
        baseBurnDelta -= Math.round(baseBurnRate * 0.3);
        savingsCashGain += 25_000;
        moraleDelta -= 22;
        productDelta -= 6;
        break;
      case 'fundraise': {
        const round = FUNDING_ROUNDS[fundingRound];
        if (round) {
          fundraiseCashGain += round.cashGain;
          equityDelta -= round.equityDilution;
          baseBurnDelta += round.baseBurnIncrease;
          moraleDelta += round.moraleBonus;
        }
        break;
      }
    }
  }

  return {
    upfrontCost,
    baseBurnDelta,
    productDelta,
    moraleDelta,
    fundraiseCashGain,
    savingsCashGain,
    equityDelta,
    hasGamble,
  };
}

export function ActionDeck({
  quarter,
  industry,
  fundingRound,
  baseBurnRate,
  actions,
  selectedActions,
  disabled,
  keyboardEnabled,
  onToggleAction,
  onSubmitQuarter,
}: ActionDeckProps) {
  const canSubmit = selectedActions.length === 2 && !disabled;

  useEffect(() => {
    if (!keyboardEnabled || disabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (
        (e.key >= '1' && e.key <= '9') ||
        (e.key === '0' && actions.length >= 10)
      ) {
        const idx = e.key === '0' ? 9 : Number(e.key) - 1;
        const item = actions[idx];
        if (!item || !item.available) return;
        const isSelected = selectedActions.includes(item.definition.id);
        if (!isSelected && selectedActions.length >= 2) return;
        e.preventDefault();
        onToggleAction(item.definition.id);
      } else if (e.key === 'Enter' && selectedActions.length === 2) {
        e.preventDefault();
        onSubmitQuarter();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    actions,
    disabled,
    keyboardEnabled,
    onSubmitQuarter,
    onToggleAction,
    selectedActions,
  ]);

  const forecast = computeForecast(
    selectedActions,
    actions,
    fundingRound,
    baseBurnRate,
  );
  const selectedClass =
    INDUSTRY_SELECTED_STYLES[industry] ?? INDUSTRY_SELECTED_STYLES.saas_ai;

  return (
    <section
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs dark:shadow-none sm:p-5"
      aria-label="Quyết định chiến thuật trong quý"
    >
      <div className="mb-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            Quyết định Quý {quarter}
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Chọn đúng 2 quyết định (phím tắt{' '}
            <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-primary)]">
              1
            </kbd>
            –
            <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-primary)]">
              {actions.length >= 10 ? '0' : String(actions.length)}
            </kbd>
            , nhấn{' '}
            <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-primary)]">
              Enter
            </kbd>{' '}
            để chốt).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="font-mono tabular-nums rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
            aria-live="polite"
          >
            {selectedActions.length}/2 đã chọn
          </span>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={onSubmitQuarter}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-[var(--bg-elevated)] disabled:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            <span className="tabular-nums">Chốt Quý {quarter}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {selectedActions.length > 0 && (
        <div
          className="mb-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs"
          aria-live="polite"
        >
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
            <Sparkles className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            Dự báo tác động:
          </span>
          <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
            Chi phí: -{formatCurrency(forecast.upfrontCost)}
          </span>
          {forecast.fundraiseCashGain > 0 && (
            <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              Vốn gọi: +{formatCurrency(forecast.fundraiseCashGain)} ({forecast.equityDelta}% CP)
            </span>
          )}
          {forecast.savingsCashGain > 0 && (
            <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              Tiết kiệm: +{formatCurrency(forecast.savingsCashGain)}
            </span>
          )}
          <span
            className={`font-mono tabular-nums ${
              forecast.baseBurnDelta <= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            Burn nền: {forecast.baseBurnDelta > 0 ? '+' : ''}
            {formatCurrency(forecast.baseBurnDelta)}
          </span>
          {forecast.productDelta !== 0 && (
            <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
              SP: {forecast.productDelta > 0 ? '+' : ''}
              {forecast.productDelta}
            </span>
          )}
          {forecast.moraleDelta !== 0 && (
            <span
              className={`font-mono tabular-nums ${
                forecast.moraleDelta >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              Tinh thần: {forecast.moraleDelta > 0 ? '+' : ''}
              {forecast.moraleDelta}
            </span>
          )}
          {forecast.hasGamble && (
            <span className="inline-flex items-center gap-1 font-medium text-fuchsia-700 dark:text-fuchsia-300">
              <Dices className="h-3.5 w-3.5" aria-hidden="true" />
              Có thẻ đánh cược xác suất
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {actions.map(
          (
            {
              definition,
              available,
              reason,
              dynamicCost,
              dynamicTags,
              effectiveGamble,
            },
            idx,
          ) => {
            const isSelected = selectedActions.includes(definition.id);
            const isLocked = !available;
            const isMaxReached = !isSelected && selectedActions.length >= 2;
            const isButtonDisabled = disabled || isLocked || isMaxReached;
            const riskLevel = definition.riskLevel ?? 'standard';
            const isExtremeRisk = riskLevel === 'extreme';
            const isHighRisk = riskLevel === 'high';
            const shortcutLabel = idx === 9 ? '0' : String(idx + 1);

            const defaultBorderClass = isExtremeRisk
              ? 'border-fuchsia-200 bg-fuchsia-50/40 hover:-translate-y-0.5 hover:border-fuchsia-400 hover:bg-fuchsia-50/70 dark:border-fuchsia-500/45 dark:bg-fuchsia-950/15 dark:hover:border-fuchsia-400 dark:hover:bg-fuchsia-950/25'
              : isHighRisk
                ? 'border-amber-200 bg-amber-50/40 hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-50/70 dark:border-amber-500/45 dark:bg-amber-950/15 dark:hover:border-amber-400 dark:hover:bg-amber-950/25'
                : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]';

            return (
              <button
                key={definition.id}
                type="button"
                aria-pressed={isSelected}
                disabled={isButtonDisabled}
                onClick={() => onToggleAction(definition.id)}
                className={`group relative flex flex-col justify-between rounded-lg border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${
                  isSelected
                    ? selectedClass
                    : isLocked
                      ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--bg-subtle)] opacity-60'
                      : isMaxReached
                        ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--bg-subtle)] opacity-55'
                        : defaultBorderClass
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <span
                        className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono text-[10px] font-semibold text-[var(--text-secondary)]"
                        aria-hidden="true"
                      >
                        {shortcutLabel}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                            {definition.title}
                          </h3>
                          {isExtremeRisk && (
                            <span className="inline-flex items-center gap-0.5 rounded border border-fuchsia-200 bg-fuchsia-50 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-fuchsia-700 dark:border-fuchsia-500/50 dark:bg-fuchsia-500/15 dark:text-fuchsia-300">
                              <Dices className="h-2.5 w-2.5" aria-hidden="true" />
                              Đánh cược
                            </span>
                          )}
                          {isHighRisk && (
                            <span className="inline-flex items-center gap-0.5 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-300">
                              <Flame className="h-2.5 w-2.5" aria-hidden="true" />
                              Rủi ro cao
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {definition.subtitle}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {dynamicCost > 0 && (
                        <span className="font-mono tabular-nums rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                          -{formatCurrency(dynamicCost)}
                        </span>
                      )}
                      {isSelected && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                      {isLocked && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {definition.description}
                  </p>

                  {effectiveGamble && (
                    <div className="mt-2.5 space-y-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                          Tỷ lệ thắng:{' '}
                          <span className="text-cyan-700 dark:text-cyan-300">
                            {Math.round(effectiveGamble.effectiveChance * 100)}%
                          </span>
                        </span>
                        {effectiveGamble.bonusLabel && (
                          <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300">
                            {effectiveGamble.bonusLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-emerald-700 dark:text-emerald-300/95">
                        <strong>Thắng:</strong> {effectiveGamble.successLabel}
                      </div>
                      <div className="text-rose-700 dark:text-rose-300/95">
                        <strong>Thua:</strong> {effectiveGamble.failureLabel}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-2.5 border-t border-[var(--border-subtle)] pt-2">
                  {isLocked && reason ? (
                    <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      Khóa: {reason}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {dynamicTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
            );
          },
        )}
      </div>
    </section>
  );
}
