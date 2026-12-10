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
          : 'flex flex-col rounded-xl border border-slate-800/90 bg-slate-900/75 p-4 sm:p-5'
      }
      aria-label="Nhật ký tài chính các quý"
    >
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Nhật ký dòng tiền
          </h2>
          <p className="text-xs text-slate-400">
            Quyết định, sự kiện &amp; định giá từng quý
          </p>
        </div>
        <FileSpreadsheet className="h-4 w-4 text-slate-500" aria-hidden="true" />
      </div>

      {completedQuarters.length === 0 ? (
        <div
          role="status"
          className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-slate-950/60 p-6 text-center"
        >
          <p className="text-xs font-medium text-slate-300">
            Chưa có dữ liệu quý đã hoàn thành
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Hãy chọn 2 quyết định bên dưới để bắt đầu Quý 1.
          </p>
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto pr-1">
          <ul role="list" className="divide-y divide-slate-800/80">
            {completedQuarters.map((item) => {
              const isPositive = item.netCashFlow >= 0;
              return (
                <li key={item.quarter} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono tabular-nums text-xs font-semibold text-zinc-200">
                      Quý {item.quarter}
                    </span>
                    <div className="flex items-center gap-2.5 font-mono tabular-nums text-xs">
                      <span className="text-cyan-400">
                        Val: {formatCurrency(item.valuation)}
                      </span>
                      <span
                        className={`font-semibold ${
                          isPositive ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {formatCurrency(item.netCashFlow)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-300">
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
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                              : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                          }`}
                        >
                          <span className="font-mono font-bold">
                            [{g.success ? 'THẮNG' : 'THẤT BẠI'} ·{' '}
                            {Math.round(g.effectiveChance * 100)}%]
                          </span>{' '}
                          <span className="font-semibold">{g.actionTitle}:</span>{' '}
                          <span>{g.summary}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Sự kiện: {item.eventTitle} ({item.eventChoiceLabel})
                  </div>
                  {item.causalLink && (
                    <div className="mt-0.5 text-[10px] font-medium text-cyan-300/90">
                      ↳ {item.causalLink}
                    </div>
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
