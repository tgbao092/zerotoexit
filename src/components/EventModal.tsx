import { useEffect, useRef } from 'react';
import { AlertOctagon, Handshake, Zap } from 'lucide-react';
import type { MarketEvent } from '../engine/types';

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
          'border-amber-300 dark:border-amber-400/60 dark:shadow-[0_0_32px_rgba(245,158,11,0.18)]',
        badge:
          'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200',
        label: `Thư chào mua chính thức · Quý ${quarter}`,
        Icon: Handshake,
      }
    : isCrisis
      ? {
          border:
            'border-rose-300 dark:border-rose-500/50 dark:shadow-[0_0_28px_rgba(244,63,94,0.16)]',
          badge:
            'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200',
          label: `Biến cố lớn cuối Quý ${quarter} · ${event.category}`,
          Icon: AlertOctagon,
        }
      : {
          border: 'border-[var(--border-subtle)]',
          badge:
            'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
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
        className={`my-auto w-full ${event.choices.length >= 3 ? 'max-w-3xl' : 'max-w-xl'} rounded-xl border bg-[var(--bg-surface)] p-5 shadow-xl dark:shadow-none sm:p-6 ${theme.border}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium ${theme.badge}`}
          >
            <BadgeIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {theme.label}
          </span>
          {isAcquisitionOffer && (
            <span className="font-mono text-[10px] uppercase tracking-widest text-amber-700 dark:text-amber-300/80">
              TERM SHEET · M&amp;A
            </span>
          )}
        </div>

        {event.causalLink && (
          <div className="mt-3 rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-medium text-cyan-800 dark:border-cyan-500/35 dark:bg-cyan-500/10 dark:text-cyan-200">
            ↳ {event.causalLink}
          </div>
        )}

        <h2
          id="event-modal-title"
          className="mt-3 text-lg font-semibold text-[var(--text-primary)]"
        >
          {event.title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {event.description}
        </p>

        <div
          className={
            event.choices.length >= 3
              ? 'mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2'
              : 'mt-5 space-y-3'
          }
        >
          {event.choices.map((choice, idx) => (
            <button
              key={choice.id}
              ref={idx === 0 ? firstChoiceRef : undefined}
              type="button"
              onClick={() => onSelectChoice(choice.id)}
              className={`flex w-full flex-col justify-between rounded-lg border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${
                event.choices.length >= 3 ? 'p-3.5' : 'p-4'
              } ${
                isAcquisitionOffer && idx === 0
                  ? 'border-amber-300 bg-amber-50/70 hover:border-amber-400 hover:bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 dark:hover:border-amber-400 dark:hover:bg-amber-500/15'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-emerald-500/60 hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {choice.label}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {choice.description}
                </p>
              </div>
              <div className="mt-2.5 inline-block self-start rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-sky-700 dark:text-sky-300">
                Tác động: {choice.impactHint}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
