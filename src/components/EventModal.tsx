import { useEffect, useRef } from 'react';
import { AlertOctagon, Handshake, Zap } from 'lucide-react';
import type { EventChoiceEffect, MarketEvent } from '../engine/types';

export interface ImpactBadge {
  key: string;
  label: string;
  toneClass: string;
}

function formatSignedUsd(value: number): string {
  const sign = value > 0 ? '+' : '-';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}$${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    const k = abs / 1_000;
    return `${sign}$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
}

function formatSignedNum(value: number): string {
  return `${value > 0 ? '+' : ''}${value}`;
}

function formatSignedPctFromMult(mult: number): string | null {
  const pct = Math.round((mult - 1) * 100);
  if (pct === 0) return null;
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

export function getChoiceImpactBadges(
  effect: EventChoiceEffect,
): ImpactBadge[] {
  const badges: ImpactBadge[] = [];
  const push = (key: string, label: string, positive: boolean, neutral = false) => {
    badges.push({
      key,
      label,
      toneClass: neutral
        ? 'tone-info'
        : positive
          ? 'tone-positive'
          : 'tone-warning',
    });
  };

  if (effect.cashDelta) {
    push('cash', `Tiền mặt ${formatSignedUsd(effect.cashDelta)}`, effect.cashDelta > 0);
  }
  if (effect.burnDelta) {
    push('burn', `Chi phí ${formatSignedUsd(effect.burnDelta)}`, effect.burnDelta < 0);
  }
  if (effect.baseBurnDelta) {
    push(
      'baseBurn',
      `Burn ${formatSignedUsd(effect.baseBurnDelta)}/q`,
      effect.baseBurnDelta < 0,
    );
  }
  if (effect.revenueMultiplier !== undefined) {
    const pct = formatSignedPctFromMult(effect.revenueMultiplier);
    if (pct) push('revenue', `Doanh thu ${pct}`, effect.revenueMultiplier > 1);
  }
  if (effect.arpuMultiplier !== undefined) {
    const pct = formatSignedPctFromMult(effect.arpuMultiplier);
    if (pct) push('arpu', `ARPU ${pct}`, effect.arpuMultiplier > 1);
  }
  if (effect.usersMultiplier !== undefined) {
    const pct = formatSignedPctFromMult(effect.usersMultiplier);
    if (pct) push('usersMult', `Users ${pct}`, effect.usersMultiplier > 1);
  }
  if (effect.usersDelta) {
    push('users', `Users ${formatSignedNum(effect.usersDelta)}`, effect.usersDelta > 0);
  }
  if (effect.productDelta) {
    push(
      'product',
      `Chất lượng ${formatSignedNum(effect.productDelta)}`,
      effect.productDelta > 0,
    );
  }
  if (effect.moraleDelta) {
    push(
      'morale',
      `Tinh thần ${formatSignedNum(effect.moraleDelta)}`,
      effect.moraleDelta > 0,
    );
  }
  if (effect.equityDelta) {
    push(
      'equity',
      `Cổ phần ${formatSignedNum(effect.equityDelta)}%`,
      effect.equityDelta > 0,
    );
  }
  if (effect.valuationMultiplierDelta) {
    const val = Number(effect.valuationMultiplierDelta.toFixed(2));
    if (val !== 0) {
      push('valuation', `Định giá ${val > 0 ? '+' : ''}${val}x`, val > 0);
    }
  }
  if (effect.techDebtDelta) {
    push(
      'techDebt',
      `Nợ KT ${formatSignedNum(effect.techDebtDelta)}`,
      effect.techDebtDelta < 0,
    );
  }
  if (effect.crashIfLowProduct) {
    badges.push({
      key: 'crashRisk',
      label: `Rủi ro SP<${effect.crashIfLowProduct.threshold}`,
      toneClass: 'tone-danger',
    });
  }
  if (effect.auctionAction?.mode === 'bid' && effect.auctionAction.bidAmount) {
    push(
      'auctionBid',
      `Đấu giá ${formatSignedUsd(-effect.auctionAction.bidAmount)}`,
      false,
    );
  } else if (
    effect.immediateExitTier === 'acquisition' ||
    effect.auctionAction?.mode === 'accept_takeover'
  ) {
    const dealLabel = effect.exitDealValue
      ? `M&A ${formatSignedUsd(effect.exitDealValue).slice(1)}`
      : 'M&A thoái vốn';
    push('exit', dealLabel, true, true);
  }
  if (effect.poachResolution?.mode === 'vision_persuade') {
    badges.push({
      key: 'poachRisk',
      label: 'Rủi ro giữ C-Level',
      toneClass: 'tone-warning',
    });
  }
  if (effect.rivalEffect) {
    if (effect.rivalEffect.revenueMultiplier !== undefined) {
      const pct = formatSignedPctFromMult(effect.rivalEffect.revenueMultiplier);
      if (pct) push('rivalRev', `Đối thủ DT ${pct}`, effect.rivalEffect.revenueMultiplier < 1);
    }
    if (effect.rivalEffect.productDelta) {
      push(
        'rivalProd',
        `Đối thủ SP ${formatSignedNum(effect.rivalEffect.productDelta)}`,
        effect.rivalEffect.productDelta < 0,
      );
    }
  }

  if (badges.length === 0) {
    badges.push({
      key: 'none',
      label: 'Không đổi',
      toneClass:
        'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
    });
  }

  return badges;
}

interface EventModalProps {
  quarter: number;
  event: MarketEvent;
  onSelectChoice: (choiceId: string) => void;
}

const CRISIS_EVENT_IDS = new Set([
  'ai_viral_spike',
  'burn_rate_audit',
  'pr_crisis_bug',
  'macro_slowdown',
  'c_level_poaching',
  'c_level_conflict',
  'consequence_regulatory_crackdown',
  'consequence_viral_backlash',
  'consequence_distressed_buyout',
  'consequence_rival_counterstrike',
  'consequence_clevel_strategy_clash',
  'consequence_tech_debt_credibility',
  'rival_price_war_blitz',
  'rival_pr_smear_campaign',
  'rival_patent_fud_notice',
]);

export function EventModal({
  quarter,
  event,
  onSelectChoice,
}: EventModalProps) {
  const firstChoiceRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstChoiceRef.current?.focus();
  }, [event.id]);

  const isAcquisitionOffer = event.id === 'midgame_acquisition_offer';
  const isCrisis = CRISIS_EVENT_IDS.has(event.id);

  const theme = isAcquisitionOffer
    ? {
        border:
          'border-[var(--status-warning)]/60 shadow-[var(--glow-risk)] dark:shadow-[var(--glow-risk),0_24px_48px_rgba(0,0,0,0.65)]',
        badge: 'tone-warning',
        label: `Thư chào mua chính thức · Quý ${quarter}`,
        Icon: Handshake,
      }
    : isCrisis
      ? {
          border:
            'border-[var(--status-danger)]/55 shadow-[var(--glow-danger)] dark:shadow-[var(--glow-danger),0_24px_48px_rgba(0,0,0,0.65)]',
          badge: 'tone-danger',
          label: `Biến cố lớn cuối Quý ${quarter} · ${event.category}`,
          Icon: AlertOctagon,
        }
      : {
          border:
            'border-[var(--status-warning)]/55 shadow-[var(--glow-risk)] dark:shadow-[var(--glow-risk),0_24px_48px_rgba(0,0,0,0.65)]',
          badge: 'tone-warning',
          label: `Sự kiện cuối Quý ${quarter} · ${event.category}`,
          Icon: Zap,
        };

  const BadgeIcon = theme.Icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div
        className={`my-auto w-full max-w-3xl rounded-xl border bg-[var(--bg-surface)] p-5 sm:p-6 ${theme.border}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider ${theme.badge}`}
          >
            <BadgeIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{theme.label}</span>
          </span>
          {isAcquisitionOffer && (
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--status-warning)]">
              TERM SHEET · M&amp;A
            </span>
          )}
        </div>

        {event.causalLink && (
          <div className="tone-valuation mt-3 rounded-md border px-3 py-1.5 text-xs font-medium">
            ↳ {event.causalLink}
          </div>
        )}

        <h2
          id="event-modal-title"
          className="mt-3 text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-[19px]"
        >
          {event.title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-[13px]">
          {event.description}
        </p>

        <div className="mt-4 flex flex-col gap-2.5">
          {event.choices.map((choice, idx) => (
            <button
              key={choice.id}
              ref={idx === 0 ? firstChoiceRef : undefined}
              type="button"
              onClick={() => onSelectChoice(choice.id)}
              className={`group flex w-full min-w-0 cursor-pointer items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--accent-primary)] hover:bg-[var(--bg-interactive)] hover:shadow-[var(--glow-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                isAcquisitionOffer && idx === 0
                  ? 'border-[var(--status-warning)]/55 bg-[color-mix(in_srgb,var(--status-warning)_8%,var(--bg-elevated))]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-elevated)]'
              }`}
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-md border border-[var(--accent-primary)]/50 bg-[color-mix(in_srgb,var(--accent-primary)_16%,transparent)] font-mono text-xs font-bold text-[var(--accent-primary-hover)]"
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-[var(--text-primary)]">
                    {choice.label}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {choice.description}
                  </p>
                  <div className="mt-2 flex min-w-0 flex-wrap gap-1.5">
                    {getChoiceImpactBadges(choice.effect).map((badge) => (
                      <span
                        key={`${choice.id}-${badge.key}`}
                        className={`inline-flex max-w-full items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-tight break-words ${badge.toneClass}`}
                      >
                        {badge.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <span className="hidden shrink-0 self-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 font-mono text-[11px] font-bold text-[var(--text-primary)] transition-colors group-hover:border-[var(--accent-primary-hover)] group-hover:bg-[var(--accent-primary)] group-hover:text-white sm:inline-flex">
                Chọn [{idx + 1}]
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
