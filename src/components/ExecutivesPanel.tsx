import {
  AlertTriangle,
  Briefcase,
  Gift,
  Minus,
  Plus,
  UserMinus,
  UserPlus,
  Users2,
} from 'lucide-react';
import { computeDepartmentPayroll, DEPARTMENT_CONFIG } from '../engine/constants';
import { formatCurrency, getRetainExecutiveCost } from '../engine/simulation';
import type {
  DepartmentHeadcount,
  DepartmentId,
  Executive,
  ExecutiveRole,
  ExecutiveTier,
} from '../engine/types';

interface ExecutivesPanelProps {
  departments: DepartmentHeadcount;
  executives: Executive[];
  executivePool: Executive[];
  playerCash: number;
  disabled: boolean;
  onHireDepartment: (department: DepartmentId) => void;
  onFireDepartment: (department: DepartmentId) => void;
  onHire: (executiveId: string) => void;
  onRetain: (executiveId: string) => void;
  onFire: (executiveId: string) => void;
}

const ROLE_BADGE_CLASS: Record<ExecutiveRole, string> = {
  CTO: 'border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-300',
  CMO: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 dark:border-fuchsia-500/40 dark:bg-fuchsia-500/15 dark:text-fuchsia-300',
  CFO: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300',
};

const TIER_BADGE_CLASS: Record<ExecutiveTier, string> = {
  Junior:
    'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
  Veteran:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300',
  Star: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300',
};

export function ExecutivesPanel({
  departments,
  executives,
  executivePool,
  playerCash,
  disabled,
  onHireDepartment,
  onFireDepartment,
  onHire,
  onRetain,
  onFire,
}: ExecutivesPanelProps) {
  const filledRoles = new Set(executives.map((e) => e.role));
  const deptPayroll = computeDepartmentPayroll(departments);
  const deptOrder: DepartmentId[] = ['engineers', 'sales', 'ops'];

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <Users2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>Đội ngũ theo bộ phận</span>
          </span>
          <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
            Quỹ lương: {formatCurrency(deptPayroll)}/Q
          </span>
        </div>

        <div className="space-y-2">
          {deptOrder.map((deptId) => {
            const cfg = DEPARTMENT_CONFIG[deptId];
            const count = departments[deptId] ?? 0;
            const canHire =
              !disabled &&
              count < cfg.maxHeadcount &&
              playerCash >= cfg.hiringFee;
            const canFire =
              !disabled && count > 0 && playerCash >= cfg.severance;

            return (
              <div
                key={deptId}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {cfg.label}
                      </span>
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                        {count}/{cfg.maxHeadcount}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                      {cfg.summary} · <span className="tabular-nums">{formatCurrency(cfg.quarterlySalary)}</span>/người/Q
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={!canFire}
                      onClick={() => onFireDepartment(deptId)}
                      title={`Sa thải 1 (${formatCurrency(cfg.severance)} đền bù, -4 tinh thần)`}
                      aria-label={`Sa thải 1 nhân sự ${cfg.label}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-rose-200 bg-rose-50 text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                    >
                      <Minus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={!canHire}
                      onClick={() => onHireDepartment(deptId)}
                      title={`Tuyển 1 (${formatCurrency(cfg.hiringFee)} phí tuyển)`}
                      aria-label={`Tuyển 1 nhân sự ${cfg.label}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <Briefcase className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span className="tabular-nums">Ban điều hành C-Level ({executives.length}/3)</span>
          </span>
          <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
            Tổng lương: {formatCurrency(executives.reduce((s, e) => s + e.quarterlySalary, 0))}/Q
          </span>
        </div>

        {executives.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-center text-[11px] text-[var(--text-secondary)]">
            Chưa có nhân sự C-Level nào. Tuyển CTO, CMO hoặc CFO bên dưới để mở khóa hiệu ứng bị động mỗi quý.
          </div>
        ) : (
          <div className="space-y-2.5">
            {executives.map((exec) => {
              const { cashCost, equityCost } = getRetainExecutiveCost(exec);
              const isAtRisk = exec.loyalty < 45;
              const canRetain = !disabled && playerCash >= cashCost;
              const canFire = !disabled && playerCash >= exec.quarterlySalary;

              return (
                <div
                  key={exec.id}
                  className={`rounded-lg border p-3 ${
                    isAtRisk
                      ? 'border-amber-300 bg-amber-50/70 dark:border-amber-500/50 dark:bg-amber-500/5'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${ROLE_BADGE_CLASS[exec.role]}`}
                        >
                          {exec.role}
                        </span>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {exec.name}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${TIER_BADGE_CLASS[exec.tier]}`}
                        >
                          {exec.tier}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {exec.summary}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono tabular-nums text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                      -{formatCurrency(exec.quarterlySalary)}/Q
                    </span>
                  </div>

                  <div className="mt-2.5">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-[var(--text-secondary)]">Trung thành</span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          isAtRisk
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {exec.loyalty}/100
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isAtRisk
                            ? 'bg-amber-400'
                            : exec.loyalty >= 70
                              ? 'bg-emerald-500'
                              : 'bg-sky-400'
                        }`}
                        style={{ width: `${exec.loyalty}%` }}
                      />
                    </div>
                    {isAtRisk && (
                      <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        <span>Nguy cơ bị đối thủ săn đầu người</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={!canRetain}
                      onClick={() => onRetain(exec.id)}
                      className="inline-flex items-center justify-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
                    >
                      <Gift className="h-3 w-3" aria-hidden="true" />
                      <span className="tabular-nums">
                        Thưởng ESOP ({formatCurrency(cashCost)} · {equityCost}%)
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={!canFire}
                      onClick={() => onFire(exec.id)}
                      className="inline-flex items-center justify-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1.5 text-[11px] font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                    >
                      <UserMinus className="h-3 w-3" aria-hidden="true" />
                      <span className="tabular-nums">Sa thải ({formatCurrency(exec.quarterlySalary)})</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
            Ứng viên C-Level ({executivePool.length})
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">Tối đa 1 người / vị trí</span>
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {executivePool.map((candidate) => {
            const roleTaken = filledRoles.has(candidate.role);
            const canAfford = playerCash >= candidate.signingBonus;
            const canHire = !disabled && !roleTaken && canAfford;

            return (
              <div
                key={candidate.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${ROLE_BADGE_CLASS[candidate.role]}`}
                      >
                        {candidate.role}
                      </span>
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {candidate.name}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${TIER_BADGE_CLASS[candidate.tier]}`}
                      >
                        {candidate.tier}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[var(--text-secondary)]">
                      {candidate.summary}
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                    Ký: <strong className="text-[var(--text-primary)]">{formatCurrency(candidate.signingBonus)}</strong> · Lương:{' '}
                    <strong className="text-rose-600 dark:text-rose-300">{formatCurrency(candidate.quarterlySalary)}/Q</strong>
                  </span>
                  <button
                    type="button"
                    disabled={!canHire}
                    onClick={() => onHire(candidate.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25"
                  >
                    <UserPlus className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {roleTaken
                        ? `Đã có ${candidate.role}`
                        : !canAfford
                          ? 'Thiếu tiền'
                          : 'Tuyển'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
