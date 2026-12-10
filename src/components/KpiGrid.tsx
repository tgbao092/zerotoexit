import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  DollarSign,
  Flame,
  HeartHandshake,
  Layers,
  TrendingUp,
  Users,
} from 'lucide-react';
import { formatCompactNumber, formatCurrency } from '../engine/simulation';
import type { MetricDelta, QuarterSnapshot } from '../engine/types';
import { AnimatedNumber } from './AnimatedNumber';

interface KpiGridProps {
  cash: number;
  revenue: number;
  burnRate: number;
  valuation: number;
  productScore: number;
  users: number;
  morale: number;
  delta: MetricDelta | null;
  history: QuarterSnapshot[];
}

function MiniSparkline({
  values,
  stroke,
}: {
  values: number[];
  stroke: string;
}) {
  if (values.length < 2) {
    return (
      <svg viewBox="0 0 80 22" className="h-5 w-16 shrink-0" aria-hidden="true">
        <line
          x1="2"
          y1="11"
          x2="78"
          y2="11"
          stroke={stroke}
          strokeOpacity="0.35"
          strokeWidth="1.5"
          strokeDasharray="2 2"
        />
      </svg>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const pts = values
    .map((v, i) => {
      const x = 2 + (i / (values.length - 1)) * 76;
      const y = 20 - ((v - min) / span) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 80 22" className="h-5 w-16 shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

function DeltaBadge({
  value,
  previousBase,
  formatter,
  invertGood = false,
}: {
  value: number | undefined;
  previousBase?: number;
  formatter: (v: number) => string;
  invertGood?: boolean;
}) {
  if (value === undefined || value === 0) {
    return <span className="text-[11px] text-slate-500">Không đổi</span>;
  }
  const isPositive = value > 0;
  const isGood = invertGood ? !isPositive : isPositive;
  const sign = isPositive ? '+' : '';
  const pct =
    previousBase && previousBase !== 0
      ? Math.round((value / Math.abs(previousBase)) * 100)
      : null;

  return (
    <span
      className={`font-mono tabular-nums text-[11px] font-medium ${
        isGood ? 'text-emerald-400' : 'text-rose-400'
      }`}
    >
      {sign}
      {formatter(value)}
      {pct !== null ? ` (${pct > 0 ? '+' : ''}${pct}%)` : ''}
    </span>
  );
}

function useFlashClass(
  value: number,
  invertGood = false,
): string {
  const prevRef = useRef(value);
  const [flash, setFlash] = useState('');

  useEffect(() => {
    const prev = prevRef.current;
    if (prev === value) return;
    prevRef.current = value;
    const isUp = value > prev;
    const isGood = invertGood ? !isUp : isUp;
    setFlash(isGood ? 'animate-flash-up' : 'animate-flash-down');
    const timer = setTimeout(() => setFlash(''), 680);
    return () => clearTimeout(timer);
  }, [invertGood, value]);

  return flash;
}

export function KpiGrid({
  cash,
  revenue,
  burnRate,
  valuation,
  productScore,
  users,
  morale,
  delta,
  history,
}: KpiGridProps) {
  const isLowCash = cash <= 50_000;
  const isLowMorale = morale <= 25;

  const cashFlash = useFlashClass(cash);
  const revFlash = useFlashClass(revenue);
  const burnFlash = useFlashClass(burnRate, true);
  const valFlash = useFlashClass(valuation);
  const usersFlash = useFlashClass(users);

  const recent = history.slice(-8);

  return (
    <section aria-label="Chỉ số cốt lõi" className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
        <article
          className={`rounded-xl border p-3.5 transition-colors ${cashFlash} ${
            isLowCash
              ? 'border-rose-500/45 bg-rose-950/25'
              : 'border-slate-800/90 bg-slate-900/75'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <DollarSign
                className={`h-3.5 w-3.5 ${isLowCash ? 'text-rose-400' : 'text-emerald-400'}`}
                aria-hidden="true"
              />
              Tiền mặt (Cash)
            </span>
            <MiniSparkline
              values={recent.map((h) => h.cash)}
              stroke={isLowCash ? '#fb7185' : '#34d399'}
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <AnimatedNumber
              value={cash}
              formatter={formatCurrency}
              className={`font-mono tabular-nums text-xl font-semibold tracking-tight ${
                isLowCash ? 'text-rose-300' : 'text-zinc-50'
              }`}
            />
            <DeltaBadge
              value={delta?.cash}
              previousBase={delta ? cash - delta.cash : undefined}
              formatter={formatCurrency}
            />
          </div>
        </article>

        <article
          className={`rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5 ${revFlash}`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Doanh thu / quý
            </span>
            <MiniSparkline
              values={recent.map((h) => h.revenue)}
              stroke="#38bdf8"
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <AnimatedNumber
              value={revenue}
              formatter={formatCurrency}
              className="font-mono tabular-nums text-xl font-semibold tracking-tight text-zinc-50"
            />
            <DeltaBadge
              value={delta?.revenue}
              previousBase={delta ? revenue - delta.revenue : undefined}
              formatter={formatCurrency}
            />
          </div>
        </article>

        <article
          className={`rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5 ${valFlash}`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp
                className="h-3.5 w-3.5 text-cyan-400"
                aria-hidden="true"
              />
              Định giá (Valuation)
            </span>
            <MiniSparkline
              values={recent.map((h) => h.valuation)}
              stroke="#22d3ee"
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <AnimatedNumber
              value={valuation}
              formatter={formatCurrency}
              className="font-mono tabular-nums text-xl font-semibold tracking-tight text-cyan-300"
            />
            <DeltaBadge
              value={delta?.valuation}
              previousBase={delta ? valuation - delta.valuation : undefined}
              formatter={formatCurrency}
            />
          </div>
        </article>

        <article
          className={`rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5 ${burnFlash}`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              Burn Rate / quý
            </span>
            <MiniSparkline
              values={recent.map((h) => h.burnRate)}
              stroke="#fbbf24"
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <AnimatedNumber
              value={burnRate}
              formatter={formatCurrency}
              className="font-mono tabular-nums text-xl font-semibold tracking-tight text-zinc-50"
            />
            <DeltaBadge
              value={delta?.burnRate}
              previousBase={delta ? burnRate - delta.burnRate : undefined}
              formatter={formatCurrency}
              invertGood
            />
          </div>
        </article>

        <article
          className={`rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5 ${usersFlash}`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Người dùng
            </span>
            <MiniSparkline
              values={recent.map((h) => h.users)}
              stroke="#34d399"
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <AnimatedNumber
              value={users}
              formatter={formatCompactNumber}
              className="font-mono tabular-nums text-xl font-semibold tracking-tight text-zinc-50"
            />
            <DeltaBadge
              value={delta?.users}
              previousBase={delta ? users - delta.users : undefined}
              formatter={formatCompactNumber}
            />
          </div>
        </article>

        <div className="grid grid-cols-2 gap-2.5">
          <article className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>Chất lượng SP</span>
              <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="font-mono tabular-nums text-lg font-semibold text-zinc-50">
                {productScore}
              </span>
              <span className="text-[11px] text-slate-500">/100</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-500 transition-all duration-300"
                style={{ width: `${productScore}%` }}
              />
            </div>
          </article>

          <article
            className={`rounded-xl border p-3.5 ${
              isLowMorale
                ? 'border-rose-500/45 bg-rose-950/25'
                : 'border-slate-800/90 bg-slate-900/75'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>Tinh thần</span>
              <HeartHandshake
                className={`h-3.5 w-3.5 ${
                  isLowMorale ? 'text-rose-400' : 'text-emerald-400'
                }`}
                aria-hidden="true"
              />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span
                className={`font-mono tabular-nums text-lg font-semibold ${
                  isLowMorale ? 'text-rose-300' : 'text-zinc-50'
                }`}
              >
                {morale}
              </span>
              <span className="text-[11px] text-slate-500">/100</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-300 ${
                  isLowMorale
                    ? 'bg-rose-500'
                    : morale <= 50
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${morale}%` }}
              />
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
