import { useState } from 'react';
import { formatCurrency } from '../engine/simulation';
import type { QuarterSnapshot } from '../engine/types';

interface FinancialChartProps {
  history: QuarterSnapshot[];
}

export function FinancialChart({ history }: FinancialChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 640;
  const height = 240;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues = history.flatMap((h) => [h.cash, h.revenue, 0]);
  const rawMax = Math.max(...allValues, 100_000);
  const rawMin = Math.min(...allValues, 0);
  const span = Math.max(1, rawMax - rawMin);

  const xForIndex = (idx: number) => {
    if (history.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (history.length - 1)) * plotW;
  };

  const yForValue = (val: number) => {
    return padTop + ((rawMax - val) / span) * plotH;
  };

  const cashPoints = history
    .map((h, i) => `${xForIndex(i).toFixed(1)},${yForValue(h.cash).toFixed(1)}`)
    .join(' ');

  const revenuePoints = history
    .map((h, i) => `${xForIndex(i).toFixed(1)},${yForValue(h.revenue).toFixed(1)}`)
    .join(' ');

  const yTicks = [rawMax, rawMin + span * 0.5, rawMin];
  const activeIndex = hoveredIdx !== null ? hoveredIdx : history.length - 1;
  const activePoint = history[activeIndex];

  return (
    <section
      className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900 p-4"
      aria-label="Biểu đồ biến động Tiền mặt và Doanh thu"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Biến động Tiền mặt &amp; Doanh thu
          </h2>
          <p className="text-xs text-zinc-400">
            Theo dõi dòng tiền tích lũy qua từng quý (USD)
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            Tiền mặt
          </span>
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
            Doanh thu
          </span>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full overflow-visible"
          role="img"
          aria-label="Biểu đồ đường Tiền mặt và Doanh thu qua các quý"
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
                  stroke="#27272a"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-zinc-500 text-[10px] tabular-nums"
                >
                  {formatCurrency(tick)}
                </text>
              </g>
            );
          })}

          {history.length > 1 && (
            <>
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

          {history.map((snap, idx) => {
            const cx = xForIndex(idx);
            const cyCash = yForValue(snap.cash);
            const cyRev = yForValue(snap.revenue);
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
                    stroke="#3f3f46"
                    strokeWidth="1"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cyCash}
                  r={isSelected ? 5 : 3.5}
                  className="fill-emerald-400 stroke-zinc-900"
                  strokeWidth="1.5"
                />
                <circle
                  cx={cx}
                  cy={cyRev}
                  r={isSelected ? 5 : 3.5}
                  className="fill-sky-400 stroke-zinc-900"
                  strokeWidth="1.5"
                />
                {showLabel && (
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-zinc-400 text-[10px] tabular-nums"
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
                  )}, Doanh thu ${formatCurrency(snap.revenue)}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {activePoint && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs">
          <span className="font-medium text-zinc-300">
            {activePoint.quarter === 0 ? 'Khởi điểm (Q0)' : `Quý ${activePoint.quarter}`}
          </span>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span className="text-emerald-400">
              Tiền mặt: {formatCurrency(activePoint.cash)}
            </span>
            <span className="text-sky-400">
              Doanh thu: {formatCurrency(activePoint.revenue)}
            </span>
            <span className="text-amber-400">
              Burn: {formatCurrency(activePoint.burnRate)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
