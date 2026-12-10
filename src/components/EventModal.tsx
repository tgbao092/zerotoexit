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
        border: 'border-amber-400/60 shadow-[0_0_32px_rgba(245,158,11,0.18)]',
        badge: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
        label: `Thư chào mua chính thức · Quý ${quarter}`,
        Icon: Handshake,
      }
    : isCrisis
      ? {
          border: 'border-rose-500/50 shadow-[0_0_28px_rgba(244,63,94,0.16)]',
          badge: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
          label: `Biến cố lớn cuối Quý ${quarter} · ${event.category}`,
          Icon: AlertOctagon,
        }
      : {
          border: 'border-slate-700/80',
          badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
          label: `Sự kiện cuối Quý ${quarter} · ${event.category}`,
          Icon: Zap,
        };

  const BadgeIcon = theme.Icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div
        className={`my-auto w-full max-w-xl rounded-xl border bg-slate-900 p-5 sm:p-6 ${theme.border}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium ${theme.badge}`}
          >
            <BadgeIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {theme.label}
          </span>
          {isAcquisitionOffer && (
            <span className="font-mono text-[10px] uppercase tracking-widest text-amber-300/80">
              TERM SHEET · M&amp;A
            </span>
          )}
        </div>

        {event.causalLink && (
          <div className="mt-3 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200">
            ↳ {event.causalLink}
          </div>
        )}

        <h2
          id="event-modal-title"
          className="mt-3 text-lg font-semibold text-zinc-50"
        >
          {event.title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
          {event.description}
        </p>

        <div className="mt-5 space-y-3">
          {event.choices.map((choice, idx) => (
            <button
              key={choice.id}
              ref={idx === 0 ? firstChoiceRef : undefined}
              type="button"
              onClick={() => onSelectChoice(choice.id)}
              className={`w-full rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                isAcquisitionOffer && idx === 0
                  ? 'border-amber-500/40 bg-amber-500/10 hover:border-amber-400 hover:bg-amber-500/15'
                  : 'border-slate-700 bg-slate-950 hover:border-emerald-500/60 hover:bg-slate-800/80'
              }`}
            >
              <div className="text-sm font-semibold text-zinc-100">
                {choice.label}
              </div>
              <p className="mt-1 text-xs text-slate-400">{choice.description}</p>
              <div className="mt-2 inline-block rounded border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-medium text-sky-300">
                Tác động: {choice.impactHint}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
