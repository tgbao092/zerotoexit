import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  DollarSign,
  Flame,
  HeartHandshake,
  HelpCircle,
  Layers,
  TrendingUp,
  Users,
  Wrench,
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
  techDebt?: number;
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
    return (
      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-medium text-[var(--text-muted)]">
        0%
      </span>
    );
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
      className={`rounded border px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-semibold ${
        isGood ? 'tone-positive' : 'tone-danger'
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

function InfoTooltip({
  id,
  label,
  text,
  activeId,
  onToggle,
  align = 'left',
}: {
  id: string;
  label: string;
  text: string;
  activeId: string | null;
  onToggle: (id: string) => void;
  align?: 'left' | 'right';
}) {
  const isOpen = activeId === id;
  return (
    <span className="group relative inline-flex items-center">
      <button
        type="button"
        aria-label={`Giải thích chỉ số ${label}`}
        aria-expanded={isOpen}
        onClick={(e) => {
          e.stopPropagation();
          if (isOpen) {
            e.currentTarget.blur();
          }
          onToggle(id);
        }}
        className="cursor-pointer rounded-full p-0.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-info)]"
      >
        <HelpCircle className="h-3 w-3" aria-hidden="true" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none absolute top-full z-30 mt-1.5 w-52 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-normal leading-snug text-[var(--text-primary)] shadow-sm transition-opacity duration-150 ${
          align === 'right' ? 'right-0' : 'left-0'
        } ${
          isOpen
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
        }`}
      >
        {text}
      </span>
    </span>
  );
}

export function KpiGrid({
  cash,
  revenue,
  burnRate,
  valuation,
  productScore,
  users,
  morale,
  techDebt = 0,
  delta,
  history,
}: KpiGridProps) {
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);
  const isLowCash = cash <= 50_000;
  const isLowMorale = morale <= 25;
  const isHighTechDebt = techDebt >= 45;
  const isWarnTechDebt = techDebt >= 30 && techDebt < 45;

  useEffect(() => {
    if (!activeTooltip) return;
    const close = () => setActiveTooltip(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [activeTooltip]);

  const toggleTooltip = (id: string) => {
    setActiveTooltip((prev) => (prev === id ? null : id));
  };

  const cashFlash = useFlashClass(cash);
  const revFlash = useFlashClass(revenue);
  const burnFlash = useFlashClass(burnRate, true);
  const valFlash = useFlashClass(valuation);
  const usersFlash = useFlashClass(users);

  const recent = history.slice(-8);

  return (
    <section aria-label="Chỉ số cốt lõi" className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <article
          className={`z2e-kpi-card rounded-lg border p-2.5 transition-colors ${cashFlash} ${
            isLowCash
              ? 'surface-danger kpi-accent-danger'
              : 'kpi-accent-positive border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <DollarSign
                className={`h-3.5 w-3.5 ${
                  isLowCash
                    ? 'text-[var(--status-danger)]'
                    : 'text-[var(--text-muted)]'
                }`}
                aria-hidden="true"
              />
              <span>Tiền mặt (Cash)</span>
              <InfoTooltip
                id="cash"
                label="Tiền mặt"
                text="Tăng nhờ Doanh thu, Gọi vốn, IPO; giảm do Burn Rate và chi phí thẻ. Quyết định trực tiếp Runway; về ≤ $0 là phá sản."
                activeId={activeTooltip}
                onToggle={toggleTooltip}
              />
            </span>
            <DeltaBadge
              value={delta?.cash}
              previousBase={delta ? cash - delta.cash : undefined}
              formatter={formatCurrency}
            />
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-2">
            <AnimatedNumber
              value={cash}
              formatter={formatCurrency}
              className={`font-mono tabular-nums text-2xl font-bold leading-none tracking-tight ${
                isLowCash
                  ? 'text-[var(--status-danger)]'
                  : 'text-[var(--text-primary)]'
              }`}
            />
            <MiniSparkline
              values={recent.map((h) => h.cash)}
              stroke={isLowCash ? 'var(--status-danger)' : 'var(--status-positive)'}
            />
          </div>
        </article>

        <article
          className={`z2e-kpi-card kpi-accent-info rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 transition-colors hover:border-[var(--border-strong)] ${revFlash}`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span>Doanh thu / quý</span>
              <InfoTooltip
                id="revenue"
                label="Doanh thu"
                text="Tăng khi có thêm Người dùng, nâng ARPU (Sales B2B) và cải thiện Chất lượng SP."
                activeId={activeTooltip}
                onToggle={toggleTooltip}
              />
            </span>
            <DeltaBadge
              value={delta?.revenue}
              previousBase={delta ? revenue - delta.revenue : undefined}
              formatter={formatCurrency}
            />
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-2">
            <AnimatedNumber
              value={revenue}
              formatter={formatCurrency}
              className="font-mono tabular-nums text-2xl font-bold leading-none tracking-tight text-[var(--text-primary)]"
            />
            <MiniSparkline
              values={recent.map((h) => h.revenue)}
              stroke="var(--status-info)"
            />
          </div>
        </article>

        <article
          className={`z2e-kpi-card kpi-accent-valuation rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 transition-colors hover:border-[var(--border-strong)] ${valFlash}`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp
                className="h-3.5 w-3.5 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <span>Định giá (Valuation)</span>
              <InfoTooltip
                id="valuation"
                label="Định giá"
                text="Tăng theo Doanh thu quy năm, Chất lượng SP, Gọi vốn, CFO và Tâm lý thị trường."
                activeId={activeTooltip}
                onToggle={toggleTooltip}
              />
            </span>
            <DeltaBadge
              value={delta?.valuation}
              previousBase={delta ? valuation - delta.valuation : undefined}
              formatter={formatCurrency}
            />
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-2">
            <AnimatedNumber
              value={valuation}
              formatter={formatCurrency}
              className="font-mono tabular-nums text-2xl font-bold leading-none tracking-tight text-[var(--text-primary)]"
            />
            <MiniSparkline
              values={recent.map((h) => h.valuation)}
              stroke="var(--status-valuation)"
            />
          </div>
        </article>

        <article
          className={`z2e-kpi-card kpi-accent-warning rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 transition-colors hover:border-[var(--border-strong)] ${burnFlash}`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span>Burn Rate / quý</span>
              <InfoTooltip
                id="burn"
                label="Burn Rate"
                text="Tiền đốt mỗi quý (chi phí nền + lương C-Level + thẻ). Nếu Doanh thu ≥ Burn Rate, Runway đạt Tự chủ dòng tiền."
                activeId={activeTooltip}
                onToggle={toggleTooltip}
                align="right"
              />
            </span>
            <DeltaBadge
              value={delta?.burnRate}
              previousBase={delta ? burnRate - delta.burnRate : undefined}
              formatter={formatCurrency}
              invertGood
            />
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-2">
            <AnimatedNumber
              value={burnRate}
              formatter={formatCurrency}
              className="font-mono tabular-nums text-2xl font-bold leading-none tracking-tight text-[var(--text-primary)]"
            />
            <MiniSparkline
              values={recent.map((h) => h.burnRate)}
              stroke="var(--status-warning)"
            />
          </div>
        </article>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <article
          className={`z2e-kpi-card rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 transition-colors hover:border-[var(--border-strong)] ${usersFlash}`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span>Người dùng</span>
              <InfoTooltip
                id="users"
                label="Người dùng"
                text="Tăng nhờ Chiến dịch tăng trưởng, CMO, M&A hoặc Viral; giảm khi khủng hoảng hoặc bị đối thủ ép."
                activeId={activeTooltip}
                onToggle={toggleTooltip}
              />
            </span>
            <DeltaBadge
              value={delta?.users}
              previousBase={delta ? users - delta.users : undefined}
              formatter={formatCompactNumber}
            />
          </div>
          <div className="mt-1.5 flex items-end justify-between gap-2">
            <AnimatedNumber
              value={users}
              formatter={formatCompactNumber}
              className="font-mono tabular-nums text-lg font-bold leading-none tracking-tight text-[var(--text-primary)]"
            />
            <MiniSparkline
              values={recent.map((h) => h.users)}
              stroke="var(--status-positive)"
            />
          </div>
        </article>

        <article className="z2e-kpi-card rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 transition-colors hover:border-[var(--border-strong)]">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span>Chất lượng SP</span>
              <InfoTooltip
                id="product"
                label="Chất lượng SP"
                text="Tăng nhờ Phát triển tính năng và CTO; cần ≥ 70 để mở khóa IPO."
                activeId={activeTooltip}
                onToggle={toggleTooltip}
              />
            </span>
            <span className="font-mono tabular-nums text-[11px] normal-case tracking-normal text-[var(--text-muted)]">
              IPO ≥ 70
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1">
              <span className="font-mono tabular-nums text-lg font-bold leading-none text-[var(--text-primary)]">
                {productScore}
              </span>
              <span className="font-mono tabular-nums text-xs text-[var(--text-muted)]">/100</span>
            </div>
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <div
                className="h-full bg-[var(--status-info)] transition-all duration-300"
                style={{ width: `${productScore}%` }}
              />
            </div>
          </div>
        </article>

        <article
          className={`z2e-kpi-card rounded-lg border px-3 py-2 transition-colors ${
            isLowMorale
              ? 'surface-danger'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <HeartHandshake
                className={`h-3.5 w-3.5 ${
                  isLowMorale
                    ? 'text-[var(--status-danger)]'
                    : 'text-[var(--text-muted)]'
                }`}
                aria-hidden="true"
              />
              <span>Tinh thần</span>
              <InfoTooltip
                id="morale"
                label="Tinh thần"
                text="Tăng nhờ Chăm sóc đội ngũ; giảm khi làm quá sức hoặc cắt giảm nhân sự. Tinh thần thấp làm giảm gắn kết C-Level; chạm 0 liên tiếp 4 quý sẽ thua do kiệt sức."
                activeId={activeTooltip}
                onToggle={toggleTooltip}
                align="left"
              />
            </span>
            <span
              className={`font-mono tabular-nums text-[11px] normal-case tracking-normal ${
                isLowMorale ? 'text-[var(--status-danger)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {isLowMorale ? 'Nguy cơ' : 'Ổn định'}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1">
              <span
                className={`font-mono tabular-nums text-lg font-bold leading-none ${
                  isLowMorale
                    ? 'text-[var(--status-danger)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {morale}
              </span>
              <span className="font-mono tabular-nums text-xs text-[var(--text-muted)]">/100</span>
            </div>
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <div
                className={`h-full transition-all duration-300 ${
                  isLowMorale
                    ? 'bg-[var(--status-danger)]'
                    : morale <= 50
                      ? 'bg-[var(--status-warning)]'
                      : 'bg-[var(--status-positive)]'
                }`}
                style={{ width: `${morale}%` }}
              />
            </div>
          </div>
        </article>

        <article
          className={`z2e-kpi-card rounded-lg border px-3 py-2 transition-colors ${
            isHighTechDebt
              ? 'surface-danger'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Wrench
                className={`h-3.5 w-3.5 ${
                  isHighTechDebt
                    ? 'text-[var(--status-danger)]'
                    : isWarnTechDebt
                      ? 'text-[var(--status-warning)]'
                      : 'text-[var(--text-muted)]'
                }`}
                aria-hidden="true"
              />
              <span>Nợ kỹ thuật</span>
              <InfoTooltip
                id="techDebt"
                label="Nợ kỹ thuật"
                text="Tăng khi chạy tốc độ cao hoặc cắt góc kỹ thuật; giảm nhờ Kỹ sư (≥ 5) và CTO. Từ 30 bắt đầu mòn Chất lượng SP, từ 50 dễ gây sự cố hệ thống; chế độ Hard yêu cầu ≤ 45 để IPO."
                activeId={activeTooltip}
                onToggle={toggleTooltip}
                align="right"
              />
            </span>
            <span
              className={`font-mono tabular-nums text-[11px] normal-case tracking-normal ${
                isHighTechDebt
                  ? 'text-[var(--status-danger)]'
                  : isWarnTechDebt
                    ? 'text-[var(--status-warning)]'
                    : 'text-[var(--text-muted)]'
              }`}
            >
              {isHighTechDebt ? 'Nguy cơ' : isWarnTechDebt ? 'Mòn SP' : 'Ổn định'}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1">
              <span
                className={`font-mono tabular-nums text-lg font-bold leading-none ${
                  isHighTechDebt
                    ? 'text-[var(--status-danger)]'
                    : isWarnTechDebt
                      ? 'text-[var(--status-warning)]'
                      : 'text-[var(--text-primary)]'
                }`}
              >
                {techDebt}
              </span>
              <span className="font-mono tabular-nums text-xs text-[var(--text-muted)]">/100</span>
            </div>
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <div
                className={`h-full transition-all duration-300 ${
                  isHighTechDebt
                    ? 'bg-[var(--status-danger)]'
                    : isWarnTechDebt
                      ? 'bg-[var(--status-warning)]'
                      : 'bg-[var(--status-positive)]'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, techDebt))}%` }}
              />
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
