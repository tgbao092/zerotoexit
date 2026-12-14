import type {
  AuctionActionEffect,
  AuctionBidLogEntry,
  AuctionEventData,
  AuctionType,
  Competitor,
  CompetitorPersonality,
  DifficultyLevel,
  GameState,
  MarketEvent,
} from './types.js';
import { computeExitWaterfall } from './waterfall.js';

function formatShortUsd(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 999_950) {
    return `$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `$${Math.round(abs / 1_000)}K`;
  }
  return `$${Math.round(abs)}`;
}

export function buildAuctionEvent(
  type: AuctionType,
  context: {
    quarter: number;
    valuation: number;
    cash: number;
    revenue: number;
    competitors: Competitor[];
    difficulty: DifficultyLevel;
  },
  rng: () => number = Math.random,
): MarketEvent {
  const activeRivals = (context.competitors ?? []).filter((c) => !c.isAcquired);

  if (type === 'distressed_ma' && activeRivals.length > 0) {
    const target = [...activeRivals].sort((a, b) => a.valuation - b.valuation)[0];
    const participants = activeRivals
      .filter((c) => c.id !== target.id)
      .map((c) => ({
        id: c.id,
        name: c.name,
        personality: c.personality,
        valuation: c.valuation,
      }));
    const startingPrice = Math.max(40_000, Math.round(target.valuation * 0.45));
    const standardBid = Math.round(startingPrice * 1.15);
    const aggressiveBid = Math.round(startingPrice * 1.38);
    const addedUsers = Math.max(80, Math.round(target.revenue / 180));

    const auction: AuctionEventData = {
      type: 'distressed_ma',
      targetName: target.name,
      targetSummary: `${target.tagline} · Doanh thu ${formatShortUsd(target.revenue)}/Q · SP ${target.productScore}/100`,
      targetValuation: target.valuation,
      targetRevenue: target.revenue,
      startingPrice,
      standardBid,
      aggressiveBid,
      rivalId: target.id,
      reward: {
        usersDelta: addedUsers,
        productDelta: 5,
        valuationMultiplierDelta: 0.35,
        acquireRivalId: target.id,
      },
      participants,
    };

    return {
      id: `auction_distressed_ma_${target.id}`,
      title: `Đấu giá M&A: Thâu tóm ${target.name}`,
      category: 'Đối thủ',
      description: `${target.name} đang gặp áp lực thanh khoản và mở bán mảng kinh doanh với giá khởi điểm ${formatShortUsd(startingPrice)}. Các đối thủ còn lại đang cân nhắc trả giá!`,
      auction,
      choices: [
        {
          id: 'auction_bid_standard',
          label: `Đặt giá Tiêu chuẩn (${formatShortUsd(standardBid)})`,
          description: `Trả ${formatShortUsd(standardBid)} (+15% giá khởi điểm) để thâu tóm ${target.name}. Nếu thua thầu không mất tiền.`,
          impactHint: `Thắng: -${formatShortUsd(standardBid)} Tiền mặt, +${addedUsers} Users, +5 SP, +0.35x Định giá`,
          effect: {
            auctionAction: { mode: 'bid', bidAmount: standardBid },
          },
        },
        {
          id: 'auction_bid_high',
          label: `Đặt giá Quyết liệt (${formatShortUsd(aggressiveBid)})`,
          description: `Đặt giá áp đảo ${formatShortUsd(aggressiveBid)} (+38% giá khởi điểm) để khóa chặt thương vụ trước đối thủ Giàu vốn.`,
          impactHint: `Thắng: -${formatShortUsd(aggressiveBid)} Tiền mặt, +${addedUsers} Users, +5 SP, +0.35x Định giá`,
          effect: {
            auctionAction: { mode: 'bid', bidAmount: aggressiveBid },
          },
        },
        {
          id: 'auction_pass',
          label: 'Bỏ qua phiên đấu giá',
          description: 'Giữ nguyên quỹ tiền mặt và để các đối thủ tự cạnh tranh.',
          impactHint: 'Không mất tiền mặt',
          effect: {
            auctionAction: { mode: 'pass' },
          },
        },
      ],
    };
  }

  if (type === 'hostile_takeover' && activeRivals.length > 0) {
    const bidder =
      activeRivals.find((c) => c.personality === 'deep_pocket') ??
      [...activeRivals].sort((a, b) => b.valuation - a.valuation)[0];
    const takeoverMult = context.difficulty === 'hard' ? 1.05 : 1.15;
    const offerValuation = Math.round(context.valuation * takeoverMult);
    const defenseBid = Math.max(
      35_000,
      Math.min(200_000, Math.round(context.valuation * 0.07)),
    );

    const auction: AuctionEventData = {
      type: 'hostile_takeover',
      targetName: `Đề nghị thâu tóm từ ${bidder.name}`,
      targetSummary: `${bidder.name} ra giá ${formatShortUsd(offerValuation)} (${Math.round(takeoverMult * 100)}% định giá hiện tại)`,
      targetValuation: offerValuation,
      startingPrice: defenseBid,
      standardBid: defenseBid,
      aggressiveBid: Math.round(defenseBid * 1.35),
      takeoverValuationMultiplier: takeoverMult,
      rivalId: bidder.id,
      reward: {
        valuationMultiplierDelta: 0.45,
        moraleDelta: 6,
      },
      participants: [
        {
          id: bidder.id,
          name: bidder.name,
          personality: bidder.personality,
          valuation: bidder.valuation,
        },
      ],
    };

    return {
      id: 'auction_hostile_takeover',
      title: `Chào mua Thâu tóm từ ${bidder.name}`,
      category: 'Đối thủ',
      description: `${bidder.name} gửi đề nghị chào mua công ty bạn ở mức ${formatShortUsd(offerValuation)}. Bạn có thể chấp nhận chốt lời M&A hoặc chi tiền phản đòn mua lại cổ phần/khóa khách hàng.`,
      auction,
      choices: [
        {
          id: 'auction_counter_bid',
          label: `Phản đòn giữ quyền kiểm soát (${formatShortUsd(defenseBid)})`,
          description: 'Chi ngân sách khóa hợp đồng chiến lược & củng cố niềm tin cổ đông.',
          impactHint: `Thắng: -${formatShortUsd(defenseBid)} Tiền mặt, +0.45x Định giá, +6 Tinh thần`,
          effect: {
            auctionAction: { mode: 'counter_bid', bidAmount: defenseBid },
          },
        },
        {
          id: 'auction_pass',
          label: 'Từ chối chào mua không chi tiền',
          description: 'Bảo toàn tiền mặt nhưng tinh thần đội ngũ dao động nhẹ.',
          impactHint: '-4 Tinh thần',
          effect: {
            auctionAction: { mode: 'pass' },
          },
        },
        {
          id: 'auction_accept_takeover',
          label: `Chấp nhận bán công ty (${formatShortUsd(offerValuation)})`,
          description: 'Kết thúc ván ngay lập tức với trạng thái M&A (Acquired).',
          impactHint: `Kết thúc ván ngay · M&A (${Math.round(takeoverMult * 100)}% định giá)`,
          effect: {
            auctionAction: { mode: 'accept_takeover' },
          },
        },
      ],
    };
  }

  // Default: strategic_contract (Enterprise / IP Auction)
  const assetVariants = [
    {
      name: 'Gói thầu Hạ tầng AI Quốc gia',
      summary: 'Hợp đồng doanh nghiệp 2 năm + nâng cấp lõi sản phẩm',
    },
    {
      name: 'Bằng sáng chế & Lõi Dữ liệu Ngành',
      summary: 'Tài sản trí tuệ giúp tăng ARPU & chất lượng sản phẩm',
    },
  ];
  const variant = assetVariants[Math.floor(rng() * assetVariants.length) % assetVariants.length];
  const baseScale = Math.max(context.valuation * 0.08, context.revenue * 0.55);
  const startingPrice = Math.max(35_000, Math.min(240_000, Math.round(baseScale)));
  const standardBid = Math.round(startingPrice * 1.15);
  const aggressiveBid = Math.round(startingPrice * 1.38);

  const auction: AuctionEventData = {
    type: 'strategic_contract',
    targetName: variant.name,
    targetSummary: variant.summary,
    targetValuation: Math.round(startingPrice * 3.5),
    startingPrice,
    standardBid,
    aggressiveBid,
    reward: {
      usersDelta: 120,
      productDelta: 6,
      arpuMultiplier: 1.12,
      valuationMultiplierDelta: 0.25,
    },
    participants: activeRivals.map((c) => ({
      id: c.id,
      name: c.name,
      personality: c.personality,
      valuation: c.valuation,
    })),
  };

  return {
    id: 'auction_strategic_contract',
    title: `Đấu giá Chiến lược: ${variant.name}`,
    category: 'Thị trường',
    description: `${variant.name} đang được đưa ra đấu giá kín với giá khởi điểm ${formatShortUsd(startingPrice)}. Các đối thủ trong ngành đều tham gia trả giá.`,
    auction,
    choices: [
      {
        id: 'auction_bid_standard',
        label: `Trả giá Tiêu chuẩn (${formatShortUsd(standardBid)})`,
        description: 'Mức giá cân bằng; nếu có đối thủ trả cao hơn bạn sẽ không bị trừ tiền.',
        impactHint: `Thắng: -${formatShortUsd(standardBid)} Tiền mặt, +120 Users, +6 SP, +12% ARPU`,
        effect: {
          auctionAction: { mode: 'bid', bidAmount: standardBid },
        },
      },
      {
        id: 'auction_bid_high',
        label: `Trả giá Áp đảo (${formatShortUsd(aggressiveBid)})`,
        description: 'Tăng mạnh khả năng thắng thầu trước các đối thủ Giàu vốn.',
        impactHint: `Thắng: -${formatShortUsd(aggressiveBid)} Tiền mặt, +120 Users, +6 SP, +12% ARPU`,
        effect: {
          auctionAction: { mode: 'bid', bidAmount: aggressiveBid },
        },
      },
      {
        id: 'auction_pass',
        label: 'Rút lui khỏi phiên đấu giá',
        description: 'Giữ tiền mặt cho các ưu tiên vận hành khác.',
        impactHint: 'Không mất tiền mặt',
        effect: {
          auctionAction: { mode: 'pass' },
        },
      },
    ],
  };
}

function getPersonalityBidCeiling(
  personality: CompetitorPersonality,
  startingPrice: number,
  difficulty: DifficultyLevel,
  rng: () => number,
): { bidAmount: number; passed: boolean } {
  const hardBoost = difficulty === 'hard' ? 0.08 : 0;
  if (personality === 'deep_pocket') {
    const mult = 1.22 + hardBoost + rng() * 0.2;
    return { bidAmount: Math.round(startingPrice * mult), passed: false };
  }
  if (personality === 'aggressive') {
    const mult = 1.08 + hardBoost + rng() * 0.2;
    return { bidAmount: Math.round(startingPrice * mult), passed: false };
  }
  // cautious: passes early if threshold exceeds safe ceiling (~0.98x)
  const mult = 0.85 + rng() * 0.2;
  const bidAmount = Math.round(startingPrice * mult);
  const passed = bidAmount < startingPrice;
  return { bidAmount, passed };
}

export function computeAiAuctionBids(
  auction: AuctionEventData,
  rng: () => number,
  difficulty: DifficultyLevel = 'standard',
): {
  highestAiBid: number;
  winningRivalId: string | null;
  winningRivalName: string | null;
  bidLog: AuctionBidLogEntry[];
} {
  let highestAiBid = 0;
  let winningRivalId: string | null = null;
  let winningRivalName: string | null = null;
  const bidLog: AuctionBidLogEntry[] = [];

  for (const participant of auction.participants) {
    const { bidAmount, passed } = getPersonalityBidCeiling(
      participant.personality,
      auction.startingPrice,
      difficulty,
      rng,
    );
    if (passed) {
      bidLog.push({
        bidderName: participant.name,
        personality: participant.personality,
        amount: bidAmount,
        status: 'pass',
      });
      continue;
    }
    bidLog.push({
      bidderName: participant.name,
      personality: participant.personality,
      amount: bidAmount,
      status: 'bid',
    });
    if (bidAmount > highestAiBid) {
      highestAiBid = bidAmount;
      winningRivalId = participant.id;
      winningRivalName = participant.name;
    }
  }

  return { highestAiBid, winningRivalId, winningRivalName, bidLog };
}

export function resolveAuctionChoice(params: {
  auction: AuctionEventData;
  action: AuctionActionEffect;
  playerCash: number;
  difficulty: DifficultyLevel;
  rng: () => number;
}): {
  won: boolean;
  acceptedTakeover: boolean;
  cashDelta: number;
  usersDelta: number;
  productDelta: number;
  arpuMultiplier: number;
  valuationMultiplierDelta: number;
  moraleDelta: number;
  acquiredRivalId: string | null;
  winningRivalId: string | null;
  exitValuationDiscount?: number;
  summaryNote: string;
  bidLog: AuctionBidLogEntry[];
} {
  const { auction, action, playerCash, difficulty, rng } = params;
  const aiResult = computeAiAuctionBids(auction, rng, difficulty);

  if (action.mode === 'accept_takeover') {
    const mult = auction.takeoverValuationMultiplier ?? 1;
    return {
      won: false,
      acceptedTakeover: true,
      cashDelta: 0,
      usersDelta: 0,
      productDelta: 0,
      arpuMultiplier: 1,
      valuationMultiplierDelta: 0,
      moraleDelta: 0,
      acquiredRivalId: null,
      winningRivalId: auction.rivalId ?? null,
      exitValuationDiscount: mult,
      summaryNote: `Chấp nhận chào mua từ ${auction.targetName} (${Math.round(mult * 100)}% định giá)`,
      bidLog: [
        ...aiResult.bidLog,
        { bidderName: 'Bạn', amount: auction.targetValuation, status: 'accept' },
      ],
    };
  }

  if (action.mode === 'pass') {
    const isTakeover = auction.type === 'hostile_takeover';
    return {
      won: false,
      acceptedTakeover: false,
      cashDelta: 0,
      usersDelta: 0,
      productDelta: 0,
      arpuMultiplier: 1,
      valuationMultiplierDelta: 0,
      moraleDelta: isTakeover ? -4 : 0,
      acquiredRivalId: null,
      winningRivalId: isTakeover ? null : aiResult.winningRivalId,
      summaryNote: isTakeover
        ? 'Từ chối chào mua thâu tóm, giữ quyền tự chủ'
        : `Bỏ qua đấu giá "${auction.targetName}"${aiResult.winningRivalName ? ` (${aiResult.winningRivalName} thắng thầu)` : ''}`,
      bidLog: [
        ...aiResult.bidLog,
        { bidderName: 'Bạn', amount: 0, status: 'pass' },
      ],
    };
  }

  const bidAmount = Math.max(0, Math.round(action.bidAmount ?? auction.standardBid));
  const canAfford = playerCash >= bidAmount;

  if (action.mode === 'counter_bid') {
    if (canAfford) {
      return {
        won: true,
        acceptedTakeover: false,
        cashDelta: -bidAmount,
        usersDelta: 0,
        productDelta: 0,
        arpuMultiplier: 1,
        valuationMultiplierDelta: auction.reward.valuationMultiplierDelta ?? 0.45,
        moraleDelta: auction.reward.moraleDelta ?? 6,
        acquiredRivalId: null,
        winningRivalId: null,
        summaryNote: `Phản đòn giữ quyền kiểm soát thành công (-${formatShortUsd(bidAmount)})`,
        bidLog: [
          ...aiResult.bidLog,
          { bidderName: 'Bạn', amount: bidAmount, status: 'counter' },
        ],
      };
    }
    return {
      won: false,
      acceptedTakeover: false,
      cashDelta: 0,
      usersDelta: 0,
      productDelta: 0,
      arpuMultiplier: 1,
      valuationMultiplierDelta: 0,
      moraleDelta: -6,
      acquiredRivalId: null,
      winningRivalId: null,
      summaryNote: 'Không đủ tiền mặt để phản đòn chào mua',
      bidLog: [
        ...aiResult.bidLog,
        { bidderName: 'Bạn', amount: bidAmount, status: 'pass' },
      ],
    };
  }

  // Standard or Aggressive Bid
  if (canAfford && bidAmount >= aiResult.highestAiBid) {
    return {
      won: true,
      acceptedTakeover: false,
      cashDelta: -bidAmount,
      usersDelta: auction.reward.usersDelta ?? 0,
      productDelta: auction.reward.productDelta ?? 0,
      arpuMultiplier: auction.reward.arpuMultiplier ?? 1,
      valuationMultiplierDelta: auction.reward.valuationMultiplierDelta ?? 0,
      moraleDelta: auction.reward.moraleDelta ?? 0,
      acquiredRivalId: auction.reward.acquireRivalId ?? null,
      winningRivalId: null,
      summaryNote: `Thắng đấu giá "${auction.targetName}" với giá ${formatShortUsd(bidAmount)}`,
      bidLog: [
        ...aiResult.bidLog,
        { bidderName: 'Bạn', amount: bidAmount, status: 'win' },
      ],
    };
  }

  return {
    won: false,
    acceptedTakeover: false,
    cashDelta: 0,
    usersDelta: 0,
    productDelta: 0,
    arpuMultiplier: 1,
    valuationMultiplierDelta: 0,
    moraleDelta: 0,
    acquiredRivalId: null,
    winningRivalId: aiResult.winningRivalId,
    summaryNote: !canAfford
      ? `Không đủ tiền mặt (${formatShortUsd(bidAmount)}) cho "${auction.targetName}"`
      : `Thua đấu giá "${auction.targetName}" trước ${aiResult.winningRivalName ?? 'đối thủ'} (${formatShortUsd(aiResult.highestAiBid)})`,
    bidLog: [
      ...aiResult.bidLog,
      { bidderName: 'Bạn', amount: bidAmount, status: 'pass' },
    ],
  };
}

export function applyMultiplayerAuctionOutcome(
  state: GameState,
  outcome: {
    role: 'winner' | 'acquired_target';
    amount: number;
    title: string;
    type: 'strategic_contract' | 'player_takeover';
  },
): GameState {
  if (state.phase === 'gameover') return state;

  if (outcome.role === 'acquired_target') {
    const salePrice = Math.round(outcome.amount);
    if (!Number.isFinite(salePrice) || salePrice < 0) {
      throw new Error('Giá trị thương vụ M&A không hợp lệ.');
    }
    const initialRevenue = state.history[0]?.revenue || state.revenue || 1;
    const waterfall = computeExitWaterfall(
      salePrice,
      state.equity,
      state.fundingRounds ?? [],
    );
    const founderPayout = waterfall.founderPayout;
    const revenueGrowthMultiple = Number(
      (state.revenue / Math.max(1, initialRevenue)).toFixed(1),
    );
    const quartersSurvived = Math.max(1, state.quarter);

    if (founderPayout <= 0) {
      return {
        ...state,
        phase: 'gameover',
        valuation: salePrice,
        hasMultiplayerInteraction: true,
        endgame: {
          victory: false,
          failureReason: 'waterfall_wipeout',
          failureSummary: `Thương vụ M&A ${formatShortUsd(salePrice)} không đủ bù trừ Convertible Note và Liquidation Preference. Founder thực nhận $0!`,
          valuation: salePrice,
          founderPayout: 0,
          finalRevenue: state.revenue,
          annualizedRevenue: state.revenue * 4,
          revenueGrowthMultiple,
          quartersSurvived,
          waterfall,
        },
      };
    }

    return {
      ...state,
      phase: 'gameover',
      valuation: salePrice,
      hasMultiplayerInteraction: true,
      endgame: {
        victory: true,
        exitTier: 'acquisition',
        exitTitle: `M&A Multiplayer — ${outcome.title}`,
        exitSummary: `Startup của bạn đã được thâu tóm trong phòng Multiplayer với giá trị ${formatShortUsd(salePrice)}.`,
        valuation: salePrice,
        founderPayout,
        finalRevenue: state.revenue,
        annualizedRevenue: state.revenue * 4,
        revenueGrowthMultiple,
        quartersSurvived,
        waterfall,
      },
    };
  }

  const amount = Math.round(outcome.amount);
  if (!Number.isFinite(amount) || amount < 0 || state.cash < amount) {
    throw new Error('Không đủ tiền mặt để thanh toán giá thắng đấu giá.');
  }
  const paid = amount;
  const isTakeover = outcome.type === 'player_takeover';
  const nextUsers = state.users + (isTakeover ? 180 : 120);
  const nextProduct = Math.min(100, state.productScore + (isTakeover ? 5 : 6));
  const nextArpu = Math.round(state.arpu * (isTakeover ? 1.08 : 1.12));
  const nextBonus = Math.min(
    5,
    Number((state.valuationMultiplierBonus + (isTakeover ? 0.5 : 0.3)).toFixed(2)),
  );
  const nextValuation = Math.round(
    state.valuation * (isTakeover ? 1.18 : 1.1),
  );

  return {
    ...state,
    cash: state.cash - paid,
    users: nextUsers,
    productScore: nextProduct,
    arpu: nextArpu,
    valuationMultiplierBonus: nextBonus,
    valuation: nextValuation,
    hasMultiplayerInteraction: true,
  };
}
