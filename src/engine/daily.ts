import { INDUSTRY_LIST } from './constants.js';
import { hashSeed, mulberry32 } from './rng.js';
import type { IndustryId, MarketSentimentId } from './types.js';

export interface DailyChallengeConfig {
  challengeDate: string;
  seed: string;
  numericSeed: number;
  industry: IndustryId;
  marketSentiment: MarketSentimentId;
}

const DAILY_SENTIMENTS: MarketSentimentId[] = [
  'tech_wave',
  'capital_boom',
  'macro_caution',
];

export function getUtcDateString(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getDailyChallengeConfig(
  dateOrIso: Date | string = new Date(),
): DailyChallengeConfig {
  const challengeDate =
    typeof dateOrIso === 'string' ? dateOrIso : getUtcDateString(dateOrIso);
  const seed = `daily-${challengeDate}`;
  const numericSeed = hashSeed(seed);
  const rng = mulberry32(numericSeed);

  const industryIdx = Math.floor(rng() * INDUSTRY_LIST.length);
  const sentimentIdx = Math.floor(rng() * DAILY_SENTIMENTS.length);

  return {
    challengeDate,
    seed,
    numericSeed,
    industry: INDUSTRY_LIST[industryIdx]?.id ?? 'saas_ai',
    marketSentiment: DAILY_SENTIMENTS[sentimentIdx] ?? 'macro_caution',
  };
}

export function getMsUntilNextUtcMidnight(now: Date = new Date()): number {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0,
  );
  return Math.max(0, nextMidnight - now.getTime());
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${hours}:${mins}:${secs}`;
}
