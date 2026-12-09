import { useEffect, useRef } from 'react';
import { Zap } from 'lucide-react';
import type { MarketEvent } from '../engine/types';

interface EventModalProps {
  quarter: number;
  event: MarketEvent;
  onSelectChoice: (choiceId: string) => void;
}

export function EventModal({
  quarter,
  event,
  onSelectChoice,
}: EventModalProps) {
  const firstChoiceRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstChoiceRef.current?.focus();
  }, [event.id]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div className="my-auto w-full max-w-xl rounded-xl border border-slate-700/80 bg-slate-900 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            Sự kiện cuối Quý {quarter} · {event.category}
          </span>
        </div>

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
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-4 text-left transition-colors hover:border-emerald-500/60 hover:bg-slate-800/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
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
