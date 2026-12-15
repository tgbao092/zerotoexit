export type IndustryId = 'fintech' | 'saas_ai' | 'commerce' | 'edtech_health';

export type GameMode = 'standard' | 'endless';

export type DifficultyLevel = 'standard' | 'hard';

export type MacroCycle = 'boom' | 'normal' | 'recession';

export type MacroShockId = 'recession' | 'credit_crunch' | 'big_rival_entry';

export type MarketRegimeId = 'growth_era' | 'efficiency_era';

export type IpoStrategy = 'conservative' | 'ambitious';

export interface IpoOfferingOptions {
  /** % of post-money shares newly issued by the company (primary). Range: [0, 50]. */
  primaryPct?: number;
  /** % of Founder's post-primary stake sold in secondary offering. Range: [0, 100]. */
  secondarySalePct?: number;
  /** Underwriting & issuance fee rate applied to gross proceeds. Range: [0, 0.25]. Default: 0.07. */
  underwritingFeeRate?: number;
}

export interface IpoCapTable {
  preFounderPct: number;
  preInvestorPct: number;
  founderPct: number;
  investorPct: number;
  publicPrimaryPct: number;
  publicSecondaryPct: number;
  publicPct: number;
}

export interface IpoAccountingSummary {
  strategy: IpoStrategy;
  primaryPct: number;
  secondarySalePct: number;
  underwritingFeeRate: number;
  preMoneyValuation: number;
  postMoneyValuation: number;
  grossPrimaryProceeds: number;
  primaryUnderwritingFee: number;
  netPrimaryProceeds: number;
  grossSecondaryProceeds: number;
  secondaryUnderwritingFee: number;
  netSecondaryProceeds: number;
  totalUnderwritingFee: number;
  companyCashBefore: number;
  companyCashAfter: number;
  founderCashBefore: number;
  founderCashAfter: number;
  founderRetainedEquityValue: number;
  capTable: IpoCapTable;
}

export type ExecutiveRole = 'CTO' | 'CMO' | 'CFO';

export type ExecutiveTier = 'Junior' | 'Veteran' | 'Star';

export interface Executive {
  id: string;
  name: string;
  role: ExecutiveRole;
  tier: ExecutiveTier;
  quarterlySalary: number;
  signingBonus: number;
  loyalty: number;
  summary: string;
  power: 1 | 2 | 3;
}

export type MarketSentimentId = 'tech_wave' | 'capital_boom' | 'macro_caution';

export type ActionId =
  | 'product_sprint'
  | 'growth_campaign'
  | 'ops_optimization'
  | 'team_culture'
  | 'b2b_sales'
  | 'fundraise'
  | 'competitive_strike'
  | 'gray_hat_viral'
  | 'all_in_ai_pivot'
  | 'predatory_pricing'
  | 'enterprise_whale_bet'
  | 'founder_stunt_pr'
  | 'hardcore_layoffs'
  | 'aggressive_data_monetization'
  | 'regulatory_arbitrage'
  | 'poach_rival_squad'
  | 'debt_for_speed_sprint'
  | 'cfo_structured_credit';

export type ActionRiskLevel = 'standard' | 'high' | 'extreme';

export interface ActionGambleConfig {
  successChance: number;
  successLabel: string;
  failureLabel: string;
}

export interface EffectiveGambleInfo extends ActionGambleConfig {
  effectiveChance: number;
  bonusLabel?: string;
}

export interface GambleOutcome {
  actionId: ActionId;
  actionTitle: string;
  success: boolean;
  effectiveChance: number;
  summary: string;
}

export type GamePhase = 'planning' | 'event' | 'gameover';

export type ExitTier = 'ipo' | 'acquisition' | 'sme';

export type FailureReason =
  | 'bankruptcy'
  | 'burnout'
  | 'waterfall_wipeout'
  | 'unprofitable_exit';

export type EventCategory = 'Thị trường' | 'Đối thủ' | 'Khách hàng' | 'Nội bộ';

export type CompetitorPersonality = 'aggressive' | 'cautious' | 'deep_pocket';

export interface Competitor {
  id: string;
  name: string;
  tagline: string;
  personality: CompetitorPersonality;
  lastReaction?: string;
  revenue: number;
  productScore: number;
  valuation: number;
  marketShare: number;
  isAcquired: boolean;
}

export type ConsequenceEventId =
  | 'consequence_regulatory_crackdown'
  | 'consequence_viral_backlash'
  | 'consequence_ai_breakthrough_reward'
  | 'consequence_distressed_buyout'
  | 'consequence_layoff_exodus'
  | 'consequence_tech_debt_outage'
  | 'consequence_rival_counterstrike'
  | 'consequence_clevel_strategy_clash'
  | 'consequence_tech_debt_credibility';

export interface PendingConsequence {
  id: ConsequenceEventId;
  triggerQuarter: number;
  sourceQuarter: number;
  sourceLabel: string;
  rivalId?: string;
}

export interface MarketNewsSnapshot {
  sentiment: MarketSentimentId;
  headline: string;
  source: string;
  tag: string;
  capturedAt: string;
}

export type DepartmentId = 'engineers' | 'sales' | 'ops';

export interface DepartmentHeadcount {
  engineers: number;
  sales: number;
  ops: number;
}

export type TermSheetType =
  | 'clean_standard'
  | 'aggressive_2x'
  | 'convertible_note';

export interface FundingRoundRecord {
  roundIndex: number;
  roundName: string;
  quarter: number;
  termSheet: TermSheetType;
  cashRaised: number;
  equityDiluted: number;
  liquidationPreferenceMultiple: number;
  convertibleDebt: number;
}

export interface ExitWaterfall {
  grossExitValue: number;
  debtRepayment: number;
  investorPreferencePayout: number;
  remainingCommonPool: number;
  founderEquityPct: number;
  founderPayout: number;
  investorTotalPayout: number;
}

export interface IndustryConfig {
  id: IndustryId;
  name: string;
  badge: string;
  description: string;
  initialCash: number;
  initialBaseBurnRate: number;
  initialProductScore: number;
  initialUsers: number;
  initialArpu: number;
  initialMorale: number;
  initialDepartments: DepartmentHeadcount;
  tam: number;
  grossMargin: number;
  baseCac: number;
  revenueBias: number;
  burnBias: number;
  preferredEventCategories: EventCategory[];
}

export interface FundingRoundConfig {
  level: number;
  name: string;
  cashGain: number;
  equityDilution: number;
  baseBurnIncrease: number;
  moraleBonus: number;
  valuationMultiplierBonus: number;
  requirementText: string;
  isUnlocked: (state: GameState) => boolean;
}

export interface ActionDefinition {
  id: ActionId;
  title: string;
  subtitle: string;
  description: string;
  oneTimeCost: number;
  tags: string[];
  riskLevel?: ActionRiskLevel;
  industryFilter?: IndustryId[];
  gamble?: ActionGambleConfig;
}

export type ActionCard = ActionDefinition;

export interface ActionAvailability {
  definition: ActionDefinition;
  available: boolean;
  reason?: string;
  dynamicCost: number;
  dynamicTags: string[];
  effectiveGamble?: EffectiveGambleInfo;
}

export type AuctionType = 'distressed_ma' | 'strategic_contract' | 'hostile_takeover';

export interface AuctionBidLogEntry {
  bidderName: string;
  personality?: CompetitorPersonality;
  amount: number;
  status: 'bid' | 'pass' | 'win' | 'counter' | 'accept';
}

export interface AuctionRewardPreview {
  usersDelta?: number;
  productDelta?: number;
  arpuMultiplier?: number;
  valuationMultiplierDelta?: number;
  moraleDelta?: number;
  acquireRivalId?: string;
}

export interface AuctionEventData {
  type: AuctionType;
  targetName: string;
  targetSummary: string;
  targetValuation: number;
  targetRevenue?: number;
  startingPrice: number;
  standardBid: number;
  aggressiveBid: number;
  takeoverValuationMultiplier?: number;
  rivalId?: string;
  reward: AuctionRewardPreview;
  participants: Array<{
    id: string;
    name: string;
    personality: CompetitorPersonality;
    valuation: number;
  }>;
}

export interface AuctionActionEffect {
  mode: 'bid' | 'pass' | 'accept_takeover' | 'counter_bid';
  bidAmount?: number;
}

export interface MultiplayerAuctionState {
  auctionId: string;
  roomId: string;
  type: 'strategic_contract' | 'player_takeover';
  title: string;
  description: string;
  targetPlayerId?: string;
  targetCompanyName: string;
  targetValuation: number;
  initiatorPlayerId: string;
  initiatorName: string;
  startingPrice: number;
  currentBid: number;
  leaderPlayerId: string;
  leaderName: string;
  status: 'open' | 'settled' | 'rejected';
  rewardSummary: string;
  bids: Array<{
    playerId: string;
    companyName: string;
    amount: number;
    action: 'bid' | 'counter' | 'accept' | 'pass';
    timestamp: string;
  }>;
  createdAt: string;
}

export interface EventChoiceEffect {
  cashDelta?: number;
  revenueMultiplier?: number;
  burnDelta?: number;
  baseBurnDelta?: number;
  productDelta?: number;
  usersMultiplier?: number;
  usersDelta?: number;
  moraleDelta?: number;
  arpuMultiplier?: number;
  equityDelta?: number;
  valuationMultiplierDelta?: number;
  immediateExitTier?: 'acquisition';
  exitValuationDiscount?: number;
  exitDealValue?: number;
  techDebtDelta?: number;
  marketSentimentOverride?: MarketSentimentId;
  auctionAction?: AuctionActionEffect;
  executiveLoyaltyDeltas?: Partial<Record<ExecutiveRole, number>>;
  poachResolution?: {
    executiveId: string;
    competitorId: string;
    mode: 'counter_offer' | 'vision_persuade' | 'let_go';
  };
  crashIfLowProduct?: {
    threshold: number;
    usersMultiplier: number;
    moraleDelta: number;
    productDelta?: number;
  };
  rivalEffect?: {
    target: 'leader' | 'all';
    revenueMultiplier?: number;
    productDelta?: number;
    reactionLabel?: string;
  };
}

export interface EventChoice {
  id: string;
  label: string;
  description: string;
  impactHint: string;
  effect: EventChoiceEffect;
}

export interface MarketEvent {
  id: string;
  title: string;
  category: EventCategory;
  industryFilter?: IndustryId[];
  description: string;
  causalLink?: string;
  auction?: AuctionEventData;
  choices: EventChoice[];
}

export interface QuarterSnapshot {
  quarter: number;
  cash: number;
  revenue: number;
  burnRate: number;
  netCashFlow: number;
  valuation: number;
  productScore: number;
  users: number;
  morale: number;
  equity: number;
  actionsTaken: ActionId[];
  gambleOutcomes?: GambleOutcome[];
  causalLink?: string;
  pressureNotes?: string[];
  eventTitle: string;
  eventChoiceLabel: string;
}

export interface MetricDelta {
  cash: number;
  revenue: number;
  burnRate: number;
  valuation: number;
  productScore: number;
  users: number;
  morale: number;
}

export interface EndgameReport {
  victory: boolean;
  failureReason?: FailureReason;
  failureSummary?: string;
  exitTier?: ExitTier;
  exitTitle?: string;
  exitSummary?: string;
  valuation: number;
  founderPayout: number;
  finalRevenue: number;
  annualizedRevenue: number;
  revenueGrowthMultiple: number;
  quartersSurvived: number;
  waterfall?: ExitWaterfall;
  ipoSummary?: IpoAccountingSummary;
  isForcedExit?: boolean;
}

export type ReplayCommand =
  | { type: 'hire_executive'; executiveId: string }
  | { type: 'retain_executive'; executiveId: string }
  | { type: 'fire_executive'; executiveId: string }
  | { type: 'hire_department'; department: DepartmentId }
  | { type: 'fire_department'; department: DepartmentId }
  | { type: 'acquire_competitor'; competitorId: string }
  | {
      type: 'execute_ipo';
      strategy: IpoStrategy;
      continueEndless: boolean;
      companyName: string;
      offering?: IpoOfferingOptions;
    }
  | {
      type: 'quarter_turn';
      actions: [ActionId, ActionId];
      eventChoiceId: string;
      termSheet?: TermSheetType;
    }
  | { type: 'mp_auction_outcome'; auctionId: string };

export interface GameState {
  industry: IndustryId;
  gameMode: GameMode;
  initialGameMode: GameMode;
  difficulty: DifficultyLevel;
  macroCycle: MacroCycle;
  marketRegime?: MarketRegimeId;
  activeMacroShock?: MacroShockId | null;
  macroShockQuartersLeft?: number;
  lastMacroShock?: MacroShockId | null;
  macroShocksTriggered?: number;
  seed: string;
  seedToken?: string | null;
  initialMarketSentiment: MarketSentimentId | null;
  challengeDate?: string | null;
  rngStep: number;
  replayLog: ReplayCommand[];
  quarter: number;
  maxQuarters: number;
  phase: GamePhase;
  cash: number;
  revenue: number;
  baseBurnRate: number;
  lastQuarterBurn: number;
  valuation: number;
  valuationMultiplierBonus: number;
  productScore: number;
  techDebt: number;
  users: number;
  arpu: number;
  morale: number;
  lowMoraleQuarters?: number;
  equity: number;
  fundingRound: number;
  fundingRounds: FundingRoundRecord[];
  pendingTermSheet?: TermSheetType | null;
  departments: DepartmentHeadcount;
  competitors: Competitor[];
  executives: Executive[];
  executivePool: Executive[];
  marketSentiment: MarketSentimentId | null;
  newsSnapshot?: MarketNewsSnapshot | null;
  pendingConsequences: PendingConsequence[];
  quarterlyWildcardActions: ActionId[];
  predatoryPricingQuarters: number;
  hasIpoed: boolean;
  ipoTicker: string | null;
  founderCash?: number;
  ipoAccounting?: IpoAccountingSummary | null;
  hasMultiplayerInteraction?: boolean;
  activeEvent: MarketEvent | null;
  pendingActions: [ActionId, ActionId] | null;
  actionStreaks?: Partial<Record<ActionId, number>>;
  seenEventIds: string[];
  history: QuarterSnapshot[];
  lastQuarterDelta: MetricDelta | null;
  endgame: EndgameReport | null;
}

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface MultiplayerRoom {
  id: string;
  room_code: string;
  host_player_id: string;
  host_user_id?: string | null;
  host_name: string;
  status: RoomStatus;
  max_quarters: number;
  seed?: string | null;
  market_sentiment?: MarketSentimentId | null;
  created_at: string;
}

export interface MultiplayerPlayer {
  id: string;
  room_id: string;
  player_id: string;
  user_id: string | null;
  display_name: string;
  company_name: string;
  industry: string;
  industry_id?: IndustryId | null;
  quarter: number;
  cash: number;
  revenue: number;
  valuation: number;
  equity: number;
  ending_status: string | null;
  is_finished: boolean;
  progress_revision?: number;
  replay_log?: ReplayCommand[];
  updated_at: string;
}
