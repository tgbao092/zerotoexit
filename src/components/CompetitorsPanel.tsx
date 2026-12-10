import { Building2, CheckCircle2, Swords } from 'lucide-react';
import { COMPETITOR_PERSONALITY_CONFIG } from '../engine/constants';
import { formatCurrency, getAcquisitionCost } from '../engine/simulation';
import type { Competitor } from '../engine/types';
import { PERSONALITY_BADGE_CLASSES } from '../services/theme';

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
          : 'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs dark:shadow-none sm:p-5'
      }
      aria-label="Đối thủ AI cùng ngành và cơ hội M&A"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {!compact && (
            <Swords className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          )}
          <div>
            <h2 className="text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
              Đối thủ cùng ngành &amp; M&amp;A
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Thị phần của bạn:{' '}
              <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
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
          const personalityKey = comp.personality ?? 'cautious';
          const personalityMeta = COMPETITOR_PERSONALITY_CONFIG[personalityKey];

          return (
            <div
              key={comp.id}
              className={`flex flex-col justify-between rounded-lg border p-3 ${
                comp.isAcquired
                  ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/5'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Building2
                        className="h-3.5 w-3.5 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        {comp.name}
                      </h3>
                      <span
                        title={personalityMeta.description}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${PERSONALITY_BADGE_CLASSES[personalityKey]}`}
                      >
                        {personalityMeta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {comp.tagline}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                    {comp.isAcquired ? 'Đã thâu tóm' : `${comp.marketShare}%`}
                  </span>
                </div>

                {!comp.isAcquired && (
                  <>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-2 font-mono tabular-nums text-[11px]">
                      <div>
                        <div className="text-[10px] text-[var(--text-muted)]">Doanh thu</div>
                        <div className="text-sky-600 dark:text-sky-400">
                          {formatCurrency(comp.revenue)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[var(--text-muted)]">SP</div>
                        <div className="text-[var(--text-primary)]">{comp.productScore}/100</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[var(--text-muted)]">Định giá</div>
                        <div className="text-cyan-700 dark:text-cyan-300">
                          {formatCurrency(comp.valuation)}
                        </div>
                      </div>
                    </div>
                    {comp.lastReaction && (
                      <div className="mt-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[10px] text-[var(--text-secondary)]">
                        Phản ứng: {comp.lastReaction}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="mt-2.5">
                {comp.isAcquired ? (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đã sáp nhập vào hệ sinh thái của bạn</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onAcquire(comp.id)}
                    className="w-full rounded-md border border-cyan-200 bg-cyan-50 px-3 py-1.5 font-mono tabular-nums text-[11px] font-semibold text-cyan-700 transition-colors hover:bg-cyan-100 disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-elevated)] disabled:text-[var(--text-muted)] dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-500/20"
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
