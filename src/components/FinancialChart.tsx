import { useState } from 'react';
import { formatCurrency } from '../engine/simulation';
import type { QuarterSnapshot } from '../engine/types';

interface FinancialChartProps {
  history: QuarterSnapshot[];
}

type ChartMode = 'cashflow' | 'valuation';

export function FinancialChart({ history }: FinancialChartProps) {
  const [mode, setMode] = useState<ChartMode>('cashflow');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 660;
  const height = 264;
  const padLeft = 62;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues =
    mode === 'cashflow'
      ? history.flatMap((h) => [h.cash, h.revenue, h.burnRate, 0])
      : history.flatMap((h) => [h.valuation, 0]);

  const rawMax = Math.max(...allValues, mode === 'valuation' ? 250_000 : 100_000);
  const rawMin = Math.min(...allValues, 0);
  const span = Math.max(1, rawMax - rawMin);

  const xForIndex = (idx: number) => {
    if (history.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (history.length - 1)) * plotW;
  };

  const yForValue = (val: number) => {
    return padTop + ((rawMax - val) / span) * plotH;
  };

  const buildPoints = (getter: (snap: QuarterSnapshot) => number) =>
    history
      .map((h, i) => `${xForIndex(i).toFixed(1)},${yForValue(getter(h)).toFixed(1)}`)
      .join(' ');

  const cashPoints = buildPoints((h) => h.cash);
  const revenuePoints = buildPoints((h) => h.revenue);
  const burnPoints = buildPoints((h) => h.burnRate);
  const valuationPoints = buildPoints((h) => h.valuation);
  const valuationArea =
    history.length > 1
      ? `${xForIndex(0).toFixed(1)},${yForValue(0).toFixed(1)} ${valuationPoints} ${xForIndex(history.length - 1).toFixed(1)},${yForValue(0).toFixed(1)}`
      : '';

  const yTicks = [rawMax, rawMin + span * 0.5, rawMin];
  const activeIndex = hoveredIdx !== null ? hoveredIdx : history.length - 1;
  const activePoint = history[activeIndex];

  return (
    <section
      className="flex flex-col rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
      aria-label="Biểu đồ tài chính và định giá"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {mode === 'cashflow'
              ? 'Biến động Tiền mặt, Doanh thu & Burn Rate'
              : 'Đà tăng trưởng Định giá công ty'}
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Rê chuột hoặc chọn mốc quý để xem chi tiết dòng tiền ròng và định giá
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5"
            role="group"
            aria-label="Chế độ biểu đồ"
          >
            <button
              type="button"
              aria-pressed={mode === 'cashflow'}
              onClick={() => setMode('cashflow')}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === 'cashflow'
                  ? 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Dòng tiền
            </button>
            <button
              type="button"
              aria-pressed={mode === 'valuation'}
              onClick={() => setMode('valuation')}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === 'valuation'
                  ? 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Định giá
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {mode === 'cashflow' ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                  Tiền mặt
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-500 dark:bg-sky-400" />
                  Doanh thu
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                  Burn
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-600 dark:bg-cyan-400" />
                Định giá (Valuation)
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-60 w-full overflow-visible sm:h-64"
          role="img"
          aria-label="Biểu đồ theo dõi chỉ số tài chính qua các quý"
        >
          {yTicks.map((tick, idx) => {
            const y = yForValue(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--chart-grid)"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[var(--text-muted)] text-[10px] font-mono tabular-nums"
                >
                  {formatCurrency(tick)}
                </text>
              </g>
            );
          })}

          {history.length > 1 && mode === 'cashflow' && (
            <>
              <polyline
                fill="none"
                stroke="var(--status-warning)"
                strokeWidth="1.75"
                strokeDasharray="4 4"
                strokeLinejoin="round"
                points={burnPoints}
              />
              <polyline
                fill="none"
                stroke="var(--status-positive)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={cashPoints}
              />
              <polyline
                fill="none"
                stroke="var(--status-info)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={revenuePoints}
              />
            </>
          )}

          {history.length > 1 && mode === 'valuation' && (
            <>
              <polygon
                fill="var(--chart-area-fill)"
                points={valuationArea}
              />
              <polyline
                fill="none"
                stroke="var(--status-valuation)"
                strokeWidth="2.75"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={valuationPoints}
              />
            </>
          )}

          {history.map((snap, idx) => {
            const cx = xForIndex(idx);
            const isSelected = idx === activeIndex;
            const showLabel =
              history.length <= 8 ||
              idx === 0 ||
              idx === history.length - 1 ||
              idx % 2 === 0;

            return (
              <g key={snap.quarter}>
                {isSelected && (
                  <line
                    x1={cx}
                    y1={padTop}
                    x2={cx}
                    y2={height - padBottom}
                    stroke="var(--chart-cursor)"
                    strokeWidth="1"
                  />
                )}

                {mode === 'cashflow' ? (
                  <>
                    <circle
                      cx={cx}
                      cy={yForValue(snap.burnRate)}
                      r={isSelected ? 4 : 2.5}
                      fill="var(--status-warning)"
                      stroke="var(--chart-dot-stroke)"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={cx}
                      cy={yForValue(snap.cash)}
                      r={isSelected ? 5 : 3.5}
                      fill="var(--status-positive)"
                      stroke="var(--chart-dot-stroke)"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={cx}
                      cy={yForValue(snap.revenue)}
                      r={isSelected ? 5 : 3.5}
                      fill="var(--status-info)"
                      stroke="var(--chart-dot-stroke)"
                      strokeWidth="1.5"
                    />
                  </>
                ) : (
                  <circle
                    cx={cx}
                    cy={yForValue(snap.valuation)}
                    r={isSelected ? 5.5 : 3.5}
                    fill="var(--status-valuation)"
                    stroke="var(--chart-dot-stroke)"
                    strokeWidth="1.5"
                  />
                )}

                {showLabel && (
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-[var(--text-secondary)] text-[10px] font-mono tabular-nums"
                  >
                    {snap.quarter === 0 ? 'BĐ' : `Q${snap.quarter}`}
                  </text>
                )}

                <rect
                  x={cx - 14}
                  y={padTop}
                  width={28}
                  height={plotH}
                  fill="transparent"
                  className="cursor-pointer"
                  tabIndex={0}
                  aria-label={`Quý ${snap.quarter}: Tiền mặt ${formatCurrency(
                    snap.cash,
                  )}, Doanh thu ${formatCurrency(snap.revenue)}, Burn ${formatCurrency(
                    snap.burnRate,
                  )}, Định giá ${formatCurrency(snap.valuation)}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => setHoveredIdx(idx)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {activePoint && (
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs sm:grid-cols-6">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Mốc thời gian
            </div>
            <div className="mt-0.5 font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {activePoint.quarter === 0 ? 'Khởi điểm (Q0)' : `Quý ${activePoint.quarter}`}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Tiền mặt
            </div>
            <div className="mt-0.5 font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(activePoint.cash)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Doanh thu
            </div>
            <div className="mt-0.5 font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
              {formatCurrency(activePoint.revenue)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Burn Rate
            </div>
            <div className="mt-0.5 font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">
              {formatCurrency(activePoint.burnRate)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Dòng tiền ròng
            </div>
            <div
              className={`mt-0.5 font-mono tabular-nums font-semibold ${
                activePoint.netCashFlow >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {activePoint.netCashFlow >= 0 ? '+' : ''}
              {formatCurrency(activePoint.netCashFlow)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Định giá
            </div>
            <div className="mt-0.5 font-mono tabular-nums font-semibold text-cyan-700 dark:text-cyan-300">
              {formatCurrency(activePoint.valuation)}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
