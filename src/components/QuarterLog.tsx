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

  if (embedded) {
    return (
      <section className="flex flex-col" aria-label="Nhật ký tài chính các quý">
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
              Hãy chọn 2 quyết định để bắt đầu Quý 1.
            </p>
          </div>
        ) : (
          <div className="max-h-[60vh] overflow-y-auto pr-1">
            <ul role="list" className="divide-y divide-[var(--border-subtle)]">
              {completedQuarters.map((item) => {
                const isPositive = item.netCashFlow >= 0;
                return (
                  <li key={item.quarter} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                        Quý {item.quarter}
                      </span>
                      <div className="flex items-center gap-2.5 font-mono tabular-nums text-xs">
                        <span className="text-[var(--status-valuation)]">
                          Val: {formatCurrency(item.valuation)}
                        </span>
                        <span
                          className={`font-semibold ${
                            isPositive
                              ? 'text-[var(--status-positive)]'
                              : 'text-[var(--status-danger)]'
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
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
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

  return (
    <section
      className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      aria-label="Bảng dữ liệu tài chính các quý"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2.5 sm:px-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Bảng dữ liệu tài chính theo quý
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Chi tiết dòng tiền, định giá, quyết định và sự kiện qua từng quý đã hoàn thành
          </p>
        </div>
        <div className="inline-flex items-center gap-2">
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono tabular-nums text-xs font-medium text-[var(--text-secondary)]">
            {completedQuarters.length} quý
          </span>
          <FileSpreadsheet className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
        </div>
      </div>

      {completedQuarters.length === 0 ? (
        <div
          role="status"
          className="flex flex-col items-center justify-center px-6 py-8 text-center"
        >
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Chưa có dữ liệu quý đã hoàn thành
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Hãy chọn 2 quyết định ở bảng trên để bắt đầu Quý 1.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <th scope="col" className="px-3.5 py-2 sm:px-4">
                  Quý
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Tiền mặt
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Doanh thu
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Burn Rate
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Dòng tiền ròng
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Định giá
                </th>
                <th scope="col" className="px-3.5 py-2 sm:px-4">
                  Quyết định &amp; Sự kiện
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {completedQuarters.map((item) => {
                const isPositive = item.netCashFlow >= 0;
                return (
                  <tr
                    key={item.quarter}
                    className="align-top transition-colors hover:bg-[var(--bg-elevated)]/60"
                  >
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-mono tabular-nums font-semibold text-[var(--status-info)] sm:px-4">
                      Q{item.quarter}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums font-medium text-[var(--text-primary)]">
                      {formatCurrency(item.cash)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                      {formatCurrency(item.revenue)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                      {formatCurrency(item.burnRate)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[11px] ${
                          isPositive ? 'tone-positive' : 'tone-danger'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {formatCurrency(item.netCashFlow)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[var(--status-valuation)]">
                      {formatCurrency(item.valuation)}
                    </td>
                    <td className="px-3.5 py-2.5 sm:px-4">
                      <div className="font-medium text-[var(--text-primary)]">
                        {item.actionsTaken
                          .map((id) => ACTION_DEFINITIONS[id]?.title ?? id)
                          .join(' · ')}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        Sự kiện: {item.eventTitle} ({item.eventChoiceLabel})
                      </div>
                      {item.gambleOutcomes && item.gambleOutcomes.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {item.gambleOutcomes.map((g) => (
                            <span
                              key={`${item.quarter}-${g.actionId}`}
                              className={`inline-block rounded border px-2 py-0.5 text-[10px] ${
                                g.success ? 'tone-positive' : 'tone-danger'
                              }`}
                            >
                              <span className="font-mono tabular-nums font-bold">
                                [{g.success ? 'THẮNG' : 'THẤT BẠI'} ·{' '}
                                {Math.round(g.effectiveChance * 100)}%]
                              </span>{' '}
                              <span className="font-semibold">{g.actionTitle}:</span>{' '}
                              {g.summary}
                            </span>
                          ))}
                        </div>
                      )}
                      {item.causalLink && (
                        <div className="mt-1 text-[11px] font-medium text-[var(--status-valuation)]">
                          ↳ {item.causalLink}
                        </div>
                      )}
                      {item.pressureNotes && item.pressureNotes.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-[var(--status-warning)]">
                          {item.pressureNotes.map((note) => (
                            <li key={note}>• {note}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
