import { ACTION_DEFINITIONS } from './actions.js';
import {
  calculateRunwayMonths,
  LOW_RUNWAY_WARNING_MONTHS,
  MORALE_WARNING_THRESHOLD,
} from './constants.js';
import type { EndgameReport, QuarterSnapshot } from './types.js';

export type DecisionFocus = 'runway' | 'morale' | 'both';
export type DecisionTone = 'positive' | 'negative' | 'mixed';

export interface KeyDecisionInsight {
  quarter: number;
  focus: DecisionFocus;
  tone: DecisionTone;
  headline: string;
  actionLabels: string[];
  eventTitle: string;
  eventChoiceLabel: string;
  runwayBefore: number;
  runwayAfter: number;
  runwaySummary: string;
  moraleBefore: number;
  moraleAfter: number;
  moraleDelta: number;
  moraleSummary: string;
  takeaway: string;
}

const RUNWAY_CAP_MONTHS = 24;

interface ScoredQuarter {
  snapshot: QuarterSnapshot;
  runwayBefore: number;
  runwayAfter: number;
  runwayDelta: number;
  moraleBefore: number;
  moraleAfter: number;
  moraleDelta: number;
  runwayScore: number;
  moraleScore: number;
}

function capRunway(months: number): number {
  return Number.isFinite(months) ? Math.min(RUNWAY_CAP_MONTHS, months) : RUNWAY_CAP_MONTHS;
}

function formatRunwayValue(months: number): string {
  if (!Number.isFinite(months)) return 'Tự chủ';
  if (months <= 0) return '0.0T';
  return `${months.toFixed(1)}T`;
}

function formatRunwaySummary(before: number, after: number): string {
  const beforeStr = formatRunwayValue(before);
  const afterStr = formatRunwayValue(after);
  if (!Number.isFinite(before) && !Number.isFinite(after)) {
    return 'Duy trì tự chủ dòng tiền';
  }
  if (!Number.isFinite(after)) {
    return `${beforeStr} → Tự chủ`;
  }
  if (!Number.isFinite(before)) {
    return `Tự chủ → ${afterStr}`;
  }
  const delta = after - before;
  const sign = delta > 0 ? '+' : '';
  return `${beforeStr} → ${afterStr} (${sign}${delta.toFixed(1)}T)`;
}

function formatMoraleSummary(before: number, after: number): string {
  const b = Math.round(before);
  const a = Math.round(after);
  const delta = a - b;
  const sign = delta > 0 ? '+' : '';
  return `${b} → ${a} (${sign}${delta})`;
}

function resolveTone(runwayDelta: number, moraleDelta: number, focus: DecisionFocus): DecisionTone {
  const primary = focus === 'morale' ? moraleDelta : runwayDelta;
  const secondary = focus === 'morale' ? runwayDelta : moraleDelta;

  if (focus === 'both') {
    if (runwayDelta >= 0 && moraleDelta >= 0) return 'positive';
    if (runwayDelta <= 0 && moraleDelta <= 0) return 'negative';
    return 'mixed';
  }
  if (primary > 0 && secondary >= -2) return 'positive';
  if (primary < 0 && secondary <= 2) return 'negative';
  if ((primary > 0 && secondary < -2) || (primary < 0 && secondary > 2)) return 'mixed';
  return primary >= 0 ? 'positive' : 'negative';
}

function buildHeadline(q: ScoredQuarter, focus: DecisionFocus): string {
  if (focus === 'runway') {
    if (q.snapshot.cash <= 0 || q.runwayAfter <= 0) return 'Cạn tiền mặt, Runway về 0';
    if (!Number.isFinite(q.runwayAfter) && Number.isFinite(q.runwayBefore)) {
      return 'Đảo chiều tự chủ dòng tiền';
    }
    return q.runwayDelta >= 0 ? 'Bước ngoặt gia cố Runway' : 'Cú sụt giảm Runway mạnh';
  }
  if (focus === 'morale') {
    if (q.moraleAfter <= 0) return 'Tinh thần chạm đáy 0/100';
    return q.moraleDelta >= 0 ? 'Phục hồi tinh thần đội ngũ' : 'Áp lực làm sụt tinh thần';
  }
  if (q.runwayDelta >= 0 && q.moraleDelta >= 0) return 'Cân bằng tốt Runway & Tinh thần';
  if (q.runwayDelta < 0 && q.moraleDelta < 0) return 'Tổn thất kép Runway & Tinh thần';
  return 'Đánh đổi giữa Runway & Tinh thần';
}

function buildTakeaway(q: ScoredQuarter, focus: DecisionFocus): string {
  const { runwayBefore, runwayAfter, runwayDelta, moraleBefore, moraleAfter, moraleDelta } = q;
  if (q.snapshot.cash <= 0 || runwayAfter <= 0) {
    return 'Chi tiêu và đốt tiền quý này đẩy tiền mặt về mức cạn kiệt, khiến startup mất hoàn toàn dư địa xoay xở.';
  }
  if (!Number.isFinite(runwayAfter) && Number.isFinite(runwayBefore)) {
    return 'Doanh thu đã vượt Burn Rate trong quý này, giúp công ty tự chủ dòng tiền và không còn phụ thuộc gọi vốn.';
  }
  if (moraleAfter <= 0) {
    return 'Tinh thần đội ngũ rơi về 0/100; nếu không phục hồi ngay, chuỗi kiệt sức 4 quý sẽ dẫn đến tan rã.';
  }
  if (focus === 'runway') {
    return runwayDelta >= 0
      ? `Quyết định giúp kéo dài Runway thêm +${runwayDelta.toFixed(1)} tháng (${formatRunwayValue(runwayBefore)} → ${formatRunwayValue(runwayAfter)}), tạo vùng đệm an toàn.`
      : `Quyết định làm Runway co hẹp ${runwayDelta.toFixed(1)} tháng (${formatRunwayValue(runwayBefore)} → ${formatRunwayValue(runwayAfter)}), đẩy áp lực dòng tiền lên cao.`;
  }
  if (focus === 'morale') {
    return moraleDelta >= 0
      ? `Tinh thần đội ngũ tăng +${Math.round(moraleDelta)} điểm (${Math.round(moraleBefore)} → ${Math.round(moraleAfter)}), giữ vững hiệu suất vận hành.`
      : `Tinh thần đội ngũ giảm ${Math.round(moraleDelta)} điểm (${Math.round(moraleBefore)} → ${Math.round(moraleAfter)}), làm tăng nguy cơ quá tải ở các quý sau.`;
  }
  return `Quý này tạo biến động đồng thời cả Runway (${runwayDelta >= 0 ? '+' : ''}${runwayDelta.toFixed(1)}T) lẫn Tinh thần (${moraleDelta >= 0 ? '+' : ''}${Math.round(moraleDelta)} điểm).`;
}

function toInsight(q: ScoredQuarter, focus: DecisionFocus): KeyDecisionInsight {
  return {
    quarter: q.snapshot.quarter,
    focus,
    tone: resolveTone(q.runwayDelta, q.moraleDelta, focus),
    headline: buildHeadline(q, focus),
    actionLabels: q.snapshot.actionsTaken.map((id) => ACTION_DEFINITIONS[id]?.title ?? id),
    eventTitle: q.snapshot.eventTitle,
    eventChoiceLabel: q.snapshot.eventChoiceLabel,
    runwayBefore: q.runwayBefore,
    runwayAfter: q.runwayAfter,
    runwaySummary: formatRunwaySummary(q.runwayBefore, q.runwayAfter),
    moraleBefore: Math.round(q.moraleBefore),
    moraleAfter: Math.round(q.moraleAfter),
    moraleDelta: Math.round(q.moraleDelta),
    moraleSummary: formatMoraleSummary(q.moraleBefore, q.moraleAfter),
    takeaway: buildTakeaway(q, focus),
  };
}

/**
 * Selects up to 3 turning-point quarters from run history, tying player actions
 * and event choices directly to Runway and Morale shifts for post-game review.
 */
export function analyzePostgameDecisions(
  history: QuarterSnapshot[],
  endgame: EndgameReport | null,
): KeyDecisionInsight[] {
  const scored: ScoredQuarter[] = [];

  for (let i = 1; i < history.length; i += 1) {
    const prev = history[i - 1];
    const curr = history[i];
    if (curr.quarter < 1) continue;

    const runwayBefore = calculateRunwayMonths(prev.cash, prev.revenue, prev.burnRate);
    const runwayAfter = calculateRunwayMonths(curr.cash, curr.revenue, curr.burnRate);
    const runwayDelta = capRunway(runwayAfter) - capRunway(runwayBefore);

    const moraleBefore = prev.morale;
    const moraleAfter = curr.morale;
    const moraleDelta = moraleAfter - moraleBefore;

    let runwayScore = Math.abs(runwayDelta) * 2;
    if (curr.cash <= 0 && prev.cash > 0) runwayScore += 18;
    if (runwayBefore >= LOW_RUNWAY_WARNING_MONTHS && runwayAfter < LOW_RUNWAY_WARNING_MONTHS) {
      runwayScore += 8;
    }
    if (Number.isFinite(runwayBefore) && !Number.isFinite(runwayAfter)) {
      runwayScore += 10;
    }
    if (endgame?.failureReason === 'bankruptcy' && runwayDelta < 0) {
      runwayScore += 5;
    }

    let moraleScore = Math.abs(moraleDelta);
    if (moraleAfter <= 0 && moraleBefore > 0) moraleScore += 16;
    if (moraleBefore >= MORALE_WARNING_THRESHOLD && moraleAfter < MORALE_WARNING_THRESHOLD) {
      moraleScore += 7;
    }
    if (moraleBefore < MORALE_WARNING_THRESHOLD && moraleAfter >= MORALE_WARNING_THRESHOLD) {
      moraleScore += 6;
    }
    if (endgame?.failureReason === 'burnout' && moraleDelta < 0) {
      moraleScore += 5;
    }

    scored.push({
      snapshot: curr,
      runwayBefore,
      runwayAfter,
      runwayDelta,
      moraleBefore,
      moraleAfter,
      moraleDelta,
      runwayScore,
      moraleScore,
    });
  }

  if (scored.length === 0) return [];

  const chosen = new Map<number, KeyDecisionInsight>();

  const topRunway = [...scored].sort((a, b) => b.runwayScore - a.runwayScore)[0];
  chosen.set(topRunway.snapshot.quarter, toInsight(topRunway, 'runway'));

  const remainingForMorale = scored.filter((q) => !chosen.has(q.snapshot.quarter));
  if (remainingForMorale.length > 0) {
    const topMorale = [...remainingForMorale].sort((a, b) => b.moraleScore - a.moraleScore)[0];
    chosen.set(topMorale.snapshot.quarter, toInsight(topMorale, 'morale'));
  }

  const remainingForThird = scored.filter((q) => !chosen.has(q.snapshot.quarter));
  if (remainingForThird.length > 0) {
    const topThird = [...remainingForThird].sort(
      (a, b) => b.runwayScore + b.moraleScore - (a.runwayScore + a.moraleScore),
    )[0];
    const focus: DecisionFocus =
      Math.abs(topThird.runwayDelta) >= 1.5 && Math.abs(topThird.moraleDelta) >= 6
        ? 'both'
        : topThird.runwayScore >= topThird.moraleScore
          ? 'runway'
          : 'morale';
    chosen.set(topThird.snapshot.quarter, toInsight(topThird, focus));
  }

  return [...chosen.values()].sort((a, b) => a.quarter - b.quarter);
}
