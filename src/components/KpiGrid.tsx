import {
  Activity,
  DollarSign,
  Flame,
  HeartHandshake,
  Layers,
  Users,
} from 'lucide-react';
import { formatCompactNumber, formatCurrency } from '../engine/simulation';
import type { MetricDelta } from '../engine/types';

interface KpiGridProps {
  cash: number;
  revenue: number;
  burnRate: number;
  productScore: number;
  users: number;
  morale: number;
  delta: MetricDelta | null;
}

function DeltaBadge({
  value,
  formatter,
  invertGood = false,
}: {
  value: number | undefined;
  formatter: (v: number) => string;
  invertGood?: boolean;
}) {
  if (value === undefined || value === 0) {
    return <span className="text-xs text-zinc-500">Không đổi</span>;
  }
  const isPositive = value > 0;
  const isGood = invertGood ? !isPositive : isPositive;
  const sign = isPositive ? '+' : '';
  return (
    <span
      className={`tabular-nums text-xs font-medium ${
        isGood ? 'text-emerald-400' : 'text-rose-400'
      }`}
    >
      {sign}
      {formatter(value)} so với quý trước
    </span>
  );
}

export function KpiGrid({
  cash,
  revenue,
  burnRate,
  productScore,
  users,
  morale,
  delta,
}: KpiGridProps) {
  return (
    <section aria-label="Chỉ số cốt lõi">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <article className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>Tiền mặt (Cash)</span>
            <DollarSign className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="mt-2 tabular-nums text-2xl font-semibold tracking-tight text-zinc-50">
            {formatCurrency(cash)}
          </div>
          <div className="mt-1">
            <DeltaBadge value={delta?.cash} formatter={formatCurrency} />
          </div>
        </article>

        <article className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>Doanh thu / quý</span>
            <Activity className="h-4 w-4 text-sky-400" aria-hidden="true" />
          </div>
          <div className="mt-2 tabular-nums text-2xl font-semibold tracking-tight text-zinc-50">
            {formatCurrency(revenue)}
          </div>
          <div className="mt-1">
            <DeltaBadge value={delta?.revenue} formatter={formatCurrency} />
          </div>
        </article>

        <article className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>Burn Rate / quý</span>
            <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-2 tabular-nums text-2xl font-semibold tracking-tight text-zinc-50">
            {formatCurrency(burnRate)}
          </div>
          <div className="mt-1">
            <DeltaBadge
              value={delta?.burnRate}
              formatter={formatCurrency}
              invertGood
            />
          </div>
        </article>

        <article className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>Chất lượng SP</span>
            <Layers className="h-4 w-4 text-sky-400" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="tabular-nums text-2xl font-semibold tracking-tight text-zinc-50">
              {productScore}
            </span>
            <span className="text-xs text-zinc-500">/ 100</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-sky-500 transition-all duration-300"
              style={{ width: `${productScore}%` }}
            />
          </div>
        </article>

        <article className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>Người dùng</span>
            <Users className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="mt-2 tabular-nums text-2xl font-semibold tracking-tight text-zinc-50">
            {formatCompactNumber(users)}
          </div>
          <div className="mt-1">
            <DeltaBadge value={delta?.users} formatter={formatCompactNumber} />
          </div>
        </article>

        <article className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>Tinh thần đội ngũ</span>
            <HeartHandshake
              className={`h-4 w-4 ${
                morale <= 25 ? 'text-rose-400' : 'text-emerald-400'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span
              className={`tabular-nums text-2xl font-semibold tracking-tight ${
                morale <= 25 ? 'text-rose-400' : 'text-zinc-50'
              }`}
            >
              {morale}
            </span>
            <span className="text-xs text-zinc-500">/ 100</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full transition-all duration-300 ${
                morale <= 25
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
    </section>
  );
}
