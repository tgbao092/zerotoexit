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
  const height = 248;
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
      className="flex flex-col rounded-xl border border-slate-800/90 bg-slate-900/75 p-4 sm:p-5"
      aria-label="Biểu đồ tài chính và định giá"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            {mode === 'cashflow'
              ? 'Biến động Tiền mặt, Doanh thu & Burn Rate'
              : 'Đà tăng trưởng Định giá công ty'}
          </h2>
          <p className="text-xs text-slate-400">
            Rê chuột hoặc chọn mốc quý để xem chi tiết dòng tiền ròng và định giá
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5"
            role="group"
            aria-label="Chế độ biểu đồ"
          >
            <button
              type="button"
              aria-pressed={mode === 'cashflow'}
              onClick={() => setMode('cashflow')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === 'cashflow'
                  ? 'bg-slate-800 text-zinc-100'
                  : 'text-slate-400 hover:text-zinc-200'
              }`}
            >
              Dòng tiền
            </button>
            <button
              type="button"
              aria-pressed={mode === 'valuation'}
              onClick={() => setMode('valuation')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === 'valuation'
                  ? 'bg-slate-800 text-zinc-100'
                  : 'text-slate-400 hover:text-zinc-200'
              }`}
            >
              Định giá
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {mode === 'cashflow' ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  Tiền mặt
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
                  Doanh thu
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  Burn
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                Định giá (Valuation)
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full overflow-visible"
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
                  stroke="#1e293b"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono tabular-nums"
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
                stroke="#fbbf24"
                strokeWidth="1.75"
                strokeDasharray="4 4"
                strokeLinejoin="round"
                points={burnPoints}
              />
              <polyline
                fill="none"
                stroke="#34d399"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={cashPoints}
              />
              <polyline
                fill="none"
                stroke="#38bdf8"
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
                fill="rgba(34, 211, 238, 0.12)"
                points={valuationArea}
              />
              <polyline
                fill="none"
                stroke="#22d3ee"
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
                    stroke="#334155"
                    strokeWidth="1"
                  />
                )}

                {mode === 'cashflow' ? (
                  <>
                    <circle
                      cx={cx}
                      cy={yForValue(snap.burnRate)}
                      r={isSelected ? 4 : 2.5}
                      className="fill-amber-400 stroke-slate-950"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={cx}
                      cy={yForValue(snap.cash)}
                      r={isSelected ? 5 : 3.5}
                      className="fill-emerald-400 stroke-slate-950"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={cx}
                      cy={yForValue(snap.revenue)}
                      r={isSelected ? 5 : 3.5}
                      className="fill-sky-400 stroke-slate-950"
                      strokeWidth="1.5"
                    />
                  </>
                ) : (
                  <circle
                    cx={cx}
                    cy={yForValue(snap.valuation)}
                    r={isSelected ? 5.5 : 3.5}
                    className="fill-cyan-400 stroke-slate-950"
                    strokeWidth="1.5"
                  />
                )}

                {showLabel && (
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] font-mono tabular-nums"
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
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/90 px-3.5 py-2 text-xs">
          <span className="font-mono font-semibold text-zinc-200">
            {activePoint.quarter === 0 ? 'Khởi điểm (Q0)' : `Quý ${activePoint.quarter}`}
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
            <span className="text-emerald-400">
              Tiền mặt: {formatCurrency(activePoint.cash)}
            </span>
            <span className="text-sky-400">
              Doanh thu: {formatCurrency(activePoint.revenue)}
            </span>
            <span className="text-amber-400">
              Burn: {formatCurrency(activePoint.burnRate)}
            </span>
            <span
              className={
                activePoint.netCashFlow >= 0 ? 'text-emerald-300' : 'text-rose-400'
              }
            >
              Ròng: {activePoint.netCashFlow >= 0 ? '+' : ''}
              {formatCurrency(activePoint.netCashFlow)}
            </span>
            <span className="text-cyan-300">
              Định giá: {formatCurrency(activePoint.valuation)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
