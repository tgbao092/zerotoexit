import { Building2, CheckCircle2, Swords } from 'lucide-react';
import { COMPETITOR_PERSONALITY_CONFIG } from '../engine/constants';
import { formatCurrency, getAcquisitionCost } from '../engine/simulation';
import type { Competitor } from '../engine/types';

interface CompetitorsPanelProps {
  competitors: Competitor[];
  playerCash: number;
  playerRevenue: number;
  disabled: boolean;
  compact?: boolean;
  onAcquire: (competitorId: string) => void;
}

export function CompetitorsPanel({
  competitors,
  playerCash,
  playerRevenue,
  disabled,
  compact = false,
  onAcquire,
}: CompetitorsPanelProps) {
  const activeRev = competitors
    .filter((c) => !c.isAcquired)
    .reduce((sum, c) => sum + c.revenue, 0);
  const totalRev = Math.max(1, playerRevenue + activeRev);
  const playerShare = ((playerRevenue / totalRev) * 100).toFixed(1);

  return (
    <section
      className={
        compact
          ? 'space-y-2.5'
          : 'rounded-xl border border-slate-800/90 bg-slate-900/75 p-4 sm:p-5'
      }
      aria-label="Đối thủ AI cùng ngành và cơ hội M&A"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {!compact && (
            <Swords className="h-4 w-4 text-amber-400" aria-hidden="true" />
          )}
          <div>
            <h2 className="text-xs font-semibold text-zinc-100 sm:text-sm">
              Đối thủ cùng ngành &amp; M&amp;A
            </h2>
            <p className="text-[11px] text-slate-400">
              Thị phần của bạn:{' '}
              <span className="font-mono font-semibold text-emerald-400">
                {playerShare}%
              </span>
            </p>
          </div>
        </div>
      </div>

      <div
        className={
          compact
            ? 'grid grid-cols-1 gap-2.5'
            : 'grid grid-cols-1 gap-3 md:grid-cols-3'
        }
      >
        {competitors.map((comp) => {
          const cost = getAcquisitionCost(comp);
          const canAfford = !comp.isAcquired && playerCash >= cost && !disabled;
          const personalityMeta =
            COMPETITOR_PERSONALITY_CONFIG[comp.personality ?? 'cautious'];

          return (
            <div
              key={comp.id}
              className={`flex flex-col justify-between rounded-lg border p-3 ${
                comp.isAcquired
                  ? 'border-emerald-500/30 bg-emerald-500/5'
                  : 'border-slate-800 bg-slate-950/90'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Building2
                        className="h-3.5 w-3.5 text-slate-400"
                        aria-hidden="true"
                      />
                      <h3 className="text-xs font-semibold text-zinc-100">
                        {comp.name}
                      </h3>
                      <span
                        title={personalityMeta.description}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${personalityMeta.badgeClass}`}
                      >
                        {personalityMeta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {comp.tagline}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                    {comp.isAcquired ? 'Đã thâu tóm' : `${comp.marketShare}%`}
                  </span>
                </div>

                {!comp.isAcquired && (
                  <>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-2 font-mono tabular-nums text-[11px]">
                      <div>
                        <div className="text-[10px] text-slate-500">Doanh thu</div>
                        <div className="text-sky-400">
                          {formatCurrency(comp.revenue)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">SP</div>
                        <div className="text-zinc-200">{comp.productScore}/100</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Định giá</div>
                        <div className="text-cyan-300">
                          {formatCurrency(comp.valuation)}
                        </div>
                      </div>
                    </div>
                    {comp.lastReaction && (
                      <div className="mt-1.5 rounded border border-slate-800/90 bg-slate-900/70 px-2 py-1 text-[10px] text-slate-300">
                        Phản ứng: {comp.lastReaction}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="mt-2.5">
                {comp.isAcquired ? (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đã sáp nhập vào hệ sinh thái của bạn</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onAcquire(comp.id)}
                    className="w-full rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-500"
                  >
                    Thâu tóm M&amp;A ({formatCurrency(cost)})
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
