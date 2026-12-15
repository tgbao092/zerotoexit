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
import {
  formatCurrency,
  getActionDiminishingMultiplier,
  hasDiminishingReturns,
} from '../engine/simulation';
import type { ActionAvailability, ActionId, IndustryId } from '../engine/types';

interface ActionDeckProps {
  quarter: number;
  industry: IndustryId;
  fundingRound: number;
  baseBurnRate: number;
  isLowRunway?: boolean;
  productSprintProfile?: { moralePenalty: number; qualityMult: number };
  actionStreaks?: Partial<Record<ActionId, number>>;
  actions: ActionAvailability[];
  selectedActions: ActionId[];
  disabled: boolean;
  keyboardEnabled: boolean;
  onToggleAction: (id: ActionId) => void;
  onSubmitQuarter: () => void;
}

const INDUSTRY_SELECTED_STYLES: Record<IndustryId, string> = {
  saas_ai:
    'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_11%,transparent)] shadow-[var(--glow-primary)]',
  fintech:
    'border-[var(--status-positive)] bg-[color-mix(in_srgb,var(--status-positive)_10%,transparent)] shadow-[var(--glow-positive)]',
  commerce:
    'border-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] shadow-[var(--glow-risk)]',
  edtech_health:
    'border-[var(--accent-cyan)] bg-[color-mix(in_srgb,var(--accent-cyan)_10%,transparent)] shadow-[var(--glow-cyan)]',
};

function computeForecast(
  selectedActions: ActionId[],
  actions: ActionAvailability[],
  fundingRound: number,
  baseBurnRate: number,
  isLowRunway = false,
  productSprintProfile = { moralePenalty: 3, qualityMult: 1 },
  actionStreaks: Partial<Record<ActionId, number>> = {},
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
    const streak = actionStreaks[id] ?? 0;
    const dimMult = hasDiminishingReturns(id)
      ? getActionDiminishingMultiplier(streak)
      : 1;

    switch (id) {
      case 'product_sprint':
        productDelta += Math.max(
          2,
          Math.round(10 * productSprintProfile.qualityMult * dimMult),
        );
        moraleDelta -= productSprintProfile.moralePenalty;
        break;
      case 'growth_campaign':
        moraleDelta -= 2;
        break;
      case 'ops_optimization':
        baseBurnDelta -= Math.round(baseBurnRate * 0.065 * dimMult);
        moraleDelta -= 3;
        if (streak >= 2) {
          productDelta -= 2;
        }
        break;
      case 'team_culture':
        moraleDelta += Math.max(4, Math.round(14 * dimMult));
        productDelta += Math.max(1, Math.round(2 * dimMult));
        break;
      case 'b2b_sales':
        moraleDelta -= 3;
        break;
      case 'competitive_strike':
        moraleDelta -= 7;
        break;
      case 'all_in_ai_pivot':
        baseBurnDelta += isLowRunway ? 4_000 : 6_000;
        break;
      case 'predatory_pricing':
        moraleDelta -= 4;
        break;
      case 'hardcore_layoffs':
        baseBurnDelta -= Math.round(baseBurnRate * (isLowRunway ? 0.35 : 0.3));
        savingsCashGain += isLowRunway ? 35_000 : 25_000;
        moraleDelta -= isLowRunway ? 18 : 22;
        productDelta -= isLowRunway ? 4 : 6;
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
  isLowRunway = false,
  productSprintProfile = { moralePenalty: 3, qualityMult: 1 },
  actionStreaks = {},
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
    isLowRunway,
    productSprintProfile,
    actionStreaks,
  );
  const selectedClass =
    INDUSTRY_SELECTED_STYLES[industry] ?? INDUSTRY_SELECTED_STYLES.saas_ai;

  return (
    <section
      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4"
      aria-label="Quyết định chiến thuật trong quý"
    >
      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] tabular-nums">
            Bộ thẻ hành động Quý {quarter}
          </h2>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Chọn đúng 2 quyết định (phím tắt{' '}
            <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-primary)]">
              1
            </kbd>
            –
            <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-primary)]">
              {actions.length >= 10 ? '0' : String(actions.length)}
            </kbd>
            , nhấn{' '}
            <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-primary)]">
              Enter
            </kbd>{' '}
            để chốt).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`font-mono tabular-nums rounded border px-2.5 py-1 text-[11px] font-semibold ${
              selectedActions.length === 2
                ? 'tone-positive'
                : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
            }`}
            aria-live="polite"
          >
            {selectedActions.length} / 2 ĐÃ CHỌN
          </span>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={onSubmitQuarter}
            className="z2e-primary-btn inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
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
            <Sparkles className="h-3.5 w-3.5 text-[var(--status-info)]" aria-hidden="true" />
            Dự báo tác động:
          </span>
          <span className="font-mono tabular-nums text-[var(--status-warning)]">
            Chi phí: -{formatCurrency(forecast.upfrontCost)}
          </span>
          {forecast.fundraiseCashGain > 0 && (
            <span className="font-mono tabular-nums text-[var(--status-positive)]">
              Vốn gọi: +{formatCurrency(forecast.fundraiseCashGain)} ({forecast.equityDelta}% CP)
            </span>
          )}
          {forecast.savingsCashGain > 0 && (
            <span className="font-mono tabular-nums text-[var(--status-positive)]">
              Tiết kiệm: +{formatCurrency(forecast.savingsCashGain)}
            </span>
          )}
          <span
            className={`font-mono tabular-nums ${
              forecast.baseBurnDelta <= 0
                ? 'text-[var(--status-positive)]'
                : 'text-[var(--status-warning)]'
            }`}
          >
            Burn nền: {forecast.baseBurnDelta > 0 ? '+' : ''}
            {formatCurrency(forecast.baseBurnDelta)}
          </span>
          {forecast.productDelta !== 0 && (
            <span className="font-mono tabular-nums text-[var(--status-info)]">
              SP: {forecast.productDelta > 0 ? '+' : ''}
              {forecast.productDelta}
            </span>
          )}
          {forecast.moraleDelta !== 0 && (
            <span
              className={`font-mono tabular-nums ${
                forecast.moraleDelta >= 0
                  ? 'text-[var(--status-positive)]'
                  : 'text-[var(--status-danger)]'
              }`}
            >
              Tinh thần: {forecast.moraleDelta > 0 ? '+' : ''}
              {forecast.moraleDelta}
            </span>
          )}
          {forecast.hasGamble && (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--status-valuation)]">
              <Dices className="h-3.5 w-3.5" aria-hidden="true" />
              Có thẻ đánh cược xác suất
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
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
              ? 'cursor-pointer border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:-translate-y-0.5 hover:border-[var(--status-valuation)] hover:bg-[var(--bg-interactive)]'
              : isHighRisk
                ? 'cursor-pointer border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:-translate-y-0.5 hover:border-[var(--status-warning)] hover:bg-[var(--bg-interactive)]'
                : 'cursor-pointer border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:-translate-y-0.5 hover:border-[var(--border-hud)] hover:bg-[var(--bg-interactive)]';

            return (
              <button
                key={definition.id}
                type="button"
                aria-pressed={isSelected}
                disabled={isButtonDisabled}
                onClick={() => onToggleAction(definition.id)}
                className={`group relative flex flex-col justify-between rounded-md border p-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                  isSelected
                    ? `cursor-pointer ${selectedClass}`
                    : isLocked
                      ? 'cursor-not-allowed border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] opacity-55'
                      : isMaxReached
                        ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--bg-subtle)] opacity-55'
                        : defaultBorderClass
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border font-mono text-[11px] font-bold ${
                          isSelected
                            ? 'border-[var(--accent-primary-hover)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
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
                            <span className="tone-valuation inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider">
                              <Dices className="h-2.5 w-2.5" aria-hidden="true" />
                              Đánh cược
                            </span>
                          )}
                          {isHighRisk && (
                            <span className="tone-warning inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider">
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
                        <span className="tone-warning font-mono tabular-nums rounded border px-2 py-0.5 text-[11px] font-medium">
                          -{formatCurrency(dynamicCost)}
                        </span>
                      )}
                      {isSelected && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--status-positive)] text-[var(--bg-canvas)]">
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
                          <span className="text-[var(--status-info)]">
                            {Math.round(effectiveGamble.effectiveChance * 100)}%
                          </span>
                        </span>
                        {effectiveGamble.bonusLabel && (
                          <span className="tone-positive rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium">
                            {effectiveGamble.bonusLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-[var(--status-positive)]">
                        <strong>Thắng:</strong> {effectiveGamble.successLabel}
                      </div>
                      <div className="text-[var(--status-danger)]">
                        <strong>Thua:</strong> {effectiveGamble.failureLabel}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-2.5 border-t border-[var(--border-subtle)] pt-2">
                  {isLocked && reason ? (
                    <p className="text-[11px] font-medium text-[var(--status-warning)]">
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
