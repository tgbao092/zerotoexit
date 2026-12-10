import { FileSpreadsheet } from 'lucide-react';
import { ACTION_DEFINITIONS } from '../engine/actions';
import { formatCurrency } from '../engine/simulation';
import type { QuarterSnapshot } from '../engine/types';

interface QuarterLogProps {
  history: QuarterSnapshot[];
  embedded?: boolean;
}

export function QuarterLog({ history, embedded = false }: QuarterLogProps) {
  const completedQuarters = history.filter((h) => h.quarter > 0).slice().reverse();

  return (
    <section
      className={
        embedded
          ? 'flex flex-col'
          : 'flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs dark:shadow-none sm:p-5'
      }
      aria-label="Nhật ký tài chính các quý"
    >
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Nhật ký dòng tiền
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Quyết định, sự kiện &amp; định giá từng quý
          </p>
        </div>
        <FileSpreadsheet className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
      </div>

      {completedQuarters.length === 0 ? (
        <div
          role="status"
          className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-center"
        >
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Chưa có dữ liệu quý đã hoàn thành
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Hãy chọn 2 quyết định bên dưới để bắt đầu Quý 1.
          </p>
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto pr-1">
          <ul role="list" className="divide-y divide-[var(--border-subtle)]">
            {completedQuarters.map((item) => {
              const isPositive = item.netCashFlow >= 0;
              return (
                <li key={item.quarter} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                      Quý {item.quarter}
                    </span>
                    <div className="flex items-center gap-2.5 font-mono tabular-nums text-xs">
                      <span className="text-cyan-700 dark:text-cyan-400">
                        Val: {formatCurrency(item.valuation)}
                      </span>
                      <span
                        className={`font-semibold ${
                          isPositive
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {formatCurrency(item.netCashFlow)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    {item.actionsTaken
                      .map((id) => ACTION_DEFINITIONS[id]?.title ?? id)
                      .join(' · ')}
                  </div>
                  {item.gambleOutcomes && item.gambleOutcomes.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      {item.gambleOutcomes.map((g) => (
                        <div
                          key={`${item.quarter}-${g.actionId}`}
                          className={`rounded border px-2 py-1 text-[10px] ${
                            g.success
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300'
                              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-300'
                          }`}
                        >
                          <span className="font-mono tabular-nums font-bold">
                            [{g.success ? 'THẮNG' : 'THẤT BẠI'} ·{' '}
                            {Math.round(g.effectiveChance * 100)}%]
                          </span>{' '}
                          <span className="font-semibold">{g.actionTitle}:</span>{' '}
                          <span>{g.summary}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    Sự kiện: {item.eventTitle} ({item.eventChoiceLabel})
                  </div>
                  {item.causalLink && (
                    <div className="mt-0.5 text-[10px] font-medium text-cyan-700 dark:text-cyan-300/90">
                      ↳ {item.causalLink}
                    </div>
                  )}
                  {item.pressureNotes && item.pressureNotes.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-[10px] text-amber-700 dark:text-amber-300/90">
                      {item.pressureNotes.map((note) => (
                        <li key={note}>• {note}</li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
