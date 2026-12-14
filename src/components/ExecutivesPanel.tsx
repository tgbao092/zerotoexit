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
  CTO: 'tone-info',
  CMO: 'tone-valuation',
  CFO: 'tone-positive',
};

const TIER_BADGE_CLASS: Record<ExecutiveTier, string> = {
  Junior:
    'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
  Veteran: 'tone-info',
  Star: 'tone-warning',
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
            <Users2 className="h-3.5 w-3.5 text-[var(--status-info)]" aria-hidden="true" />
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
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-semibold text-[var(--status-info)]">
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
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-[color-mix(in_srgb,var(--status-danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-danger)_10%,transparent)] text-[var(--status-danger)] transition-colors hover:bg-[color-mix(in_srgb,var(--status-danger)_18%,transparent)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={!canHire}
                      onClick={() => onHireDepartment(deptId)}
                      title={`Tuyển 1 (${formatCurrency(cfg.hiringFee)} phí tuyển)`}
                      aria-label={`Tuyển 1 nhân sự ${cfg.label}`}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-[color-mix(in_srgb,var(--status-positive)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-positive)_10%,transparent)] text-[var(--status-positive)] transition-colors hover:bg-[color-mix(in_srgb,var(--status-positive)_18%,transparent)] disabled:cursor-not-allowed disabled:opacity-40"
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
            <Briefcase className="h-3.5 w-3.5 text-[var(--status-positive)]" aria-hidden="true" />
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
                      ? 'border-[color-mix(in_srgb,var(--status-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]'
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
                    <span className="shrink-0 font-mono tabular-nums text-[11px] font-semibold text-[var(--status-danger)]">
                      -{formatCurrency(exec.quarterlySalary)}/Q
                    </span>
                  </div>

                  <div className="mt-2.5">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-[var(--text-secondary)]">Trung thành</span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          isAtRisk
                            ? 'text-[var(--status-warning)]'
                            : 'text-[var(--status-positive)]'
                        }`}
                      >
                        {exec.loyalty}/100
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isAtRisk
                            ? 'bg-[var(--status-warning)]'
                            : exec.loyalty >= 70
                              ? 'bg-[var(--status-positive)]'
                              : 'bg-[var(--status-info)]'
                        }`}
                        style={{ width: `${exec.loyalty}%` }}
                      />
                    </div>
                    {isAtRisk && (
                      <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-[var(--status-warning)]">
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
                      className="inline-flex cursor-pointer items-center justify-center gap-1 rounded border border-[color-mix(in_srgb,var(--status-positive)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-positive)_10%,transparent)] px-2 py-1.5 text-[11px] font-medium text-[var(--status-positive)] transition-colors hover:bg-[color-mix(in_srgb,var(--status-positive)_18%,transparent)] disabled:cursor-not-allowed disabled:opacity-45"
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
                      className="inline-flex cursor-pointer items-center justify-center gap-1 rounded border border-[color-mix(in_srgb,var(--status-danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-danger)_10%,transparent)] px-2 py-1.5 text-[11px] font-medium text-[var(--status-danger)] transition-colors hover:bg-[color-mix(in_srgb,var(--status-danger)_18%,transparent)] disabled:cursor-not-allowed disabled:opacity-45"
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

        <div className="space-y-2">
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
                    <strong className="text-[var(--status-danger)]">{formatCurrency(candidate.quarterlySalary)}/Q</strong>
                  </span>
                  <button
                    type="button"
                    disabled={!canHire}
                    onClick={() => onHire(candidate.id)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-[color-mix(in_srgb,var(--status-info)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--status-info)] transition-colors hover:bg-[color-mix(in_srgb,var(--status-info)_18%,transparent)] disabled:cursor-not-allowed disabled:opacity-40"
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
