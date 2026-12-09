import { FileSpreadsheet } from 'lucide-react';
import { ACTION_DEFINITIONS } from '../engine/actions';
import { formatCurrency } from '../engine/simulation';
import type { QuarterSnapshot } from '../engine/types';

interface QuarterLogProps {
  history: QuarterSnapshot[];
}

export function QuarterLog({ history }: QuarterLogProps) {
  const completedQuarters = history.filter((h) => h.quarter > 0).slice().reverse();

  return (
    <section
      className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900 p-4"
      aria-label="Nhật ký tài chính các quý"
    >
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Nhật ký dòng tiền
          </h2>
          <p className="text-xs text-zinc-400">
            Lịch sử quyết định và sự kiện từng quý
          </p>
        </div>
        <FileSpreadsheet className="h-4 w-4 text-zinc-500" aria-hidden="true" />
      </div>

      {completedQuarters.length === 0 ? (
        <div
          role="status"
          className="flex flex-1 flex-col items-center justify-center rounded-md border border-dashed border-zinc-800 bg-zinc-950/60 p-6 text-center"
        >
          <p className="text-xs font-medium text-zinc-300">
            Chưa có dữ liệu quý đã hoàn thành
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Hãy chọn 2 quyết định bên dưới để bắt đầu Quý 1.
          </p>
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto pr-1">
          <ul role="list" className="divide-y divide-zinc-800/80">
            {completedQuarters.map((item) => {
              const isPositive = item.netCashFlow >= 0;
              return (
                <li key={item.quarter} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums text-xs font-semibold text-zinc-200">
                      Quý {item.quarter}
                    </span>
                    <span
                      className={`tabular-nums text-xs font-semibold ${
                        isPositive ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {formatCurrency(item.netCashFlow)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-zinc-400">
                    {item.actionsTaken
                      .map((id) => ACTION_DEFINITIONS[id].title)
                      .join(' · ')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500">
                    Sự kiện: {item.eventTitle} ({item.eventChoiceLabel})
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
