import { buildAuctionEvent } from './auction';
import type {
  Competitor,
  DifficultyLevel,
  EventCategory,
  Executive,
  MarketEvent,
  PendingConsequence,
} from './types';

export const MARKET_EVENTS: MarketEvent[] = [
  {
    id: 'macro_slowdown',
    title: 'Suy thoái vĩ mô nhẹ',
    category: 'Thị trường',
    description:
      'Doanh nghiệp thắt chặt chi tiêu phần mềm, tỷ lệ gia hạn hợp đồng chậm lại trong quý này.',
    choices: [
      {
        id: 'discount_retention',
        label: 'Giảm giá 15% để giữ chân khách hàng',
        description: 'Chấp nhận giảm doanh thu quý này nhưng bảo toàn tập người dùng.',
        impactHint: '-15% Doanh thu quý, +3 Tinh thần',
        effect: { revenueMultiplier: 0.85, moraleDelta: 3 },
      },
      {
        id: 'hold_pricing',
        label: 'Giữ nguyên bảng giá, tập trung khách VIP',
        description: 'Bảo vệ biên lợi nhuận nhưng mất một phần khách hàng nhỏ.',
        impactHint: '-12% Người dùng, +5% ARPU',
        effect: { usersMultiplier: 0.88, arpuMultiplier: 1.05 },
      },
    ],
  },
  {
    id: 'competitor_feature',
    title: 'Đối thủ tung tính năng AI đột phá',
    category: 'Đối thủ',
    description:
      'Đối thủ trực tiếp vừa ra mắt tính năng tự động hóa mới và chạy truyền thông rầm rộ.',
    choices: [
      {
        id: 'crunch_response',
        label: 'Huy động đội ngũ làm thêm giờ đáp trả',
        description: 'Ra mắt bản vá nhanh để bắt kịp thị trường ngay trong quý.',
        impactHint: '+8 Chất lượng SP, +$12K Chi phí, -10 Tinh thần',
        effect: { productDelta: 8, burnDelta: 12_000, moraleDelta: -10 },
      },
      {
        id: 'niche_focus',
        label: 'Bỏ qua cuộc đua, tập trung phân khúc ngách',
        description: 'Giữ nhịp độ ổn định và chiều sâu phục vụ khách hàng hiện tại.',
        impactHint: '-8% Người dùng, +4 Tinh thần',
        effect: { usersMultiplier: 0.92, moraleDelta: 4 },
      },
    ],
  },
  {
    id: 'b2b_enterprise_deal',
    title: 'Cơ hội hợp tác B2B lớn',
    category: 'Khách hàng',
    description:
      'Một tập đoàn bán lẻ muốn ký gói doanh nghiệp lớn nhưng yêu cầu tùy chỉnh bảo mật riêng.',
    choices: [
      {
        id: 'accept_custom_deal',
        label: 'Nhận hợp đồng và tùy chỉnh gấp',
        description: 'Thu về khoản tiền ký kết lớn nhưng đội kỹ thuật chịu áp lực cao.',
        impactHint: '+$45K Tiền mặt, +10% ARPU, -6 Tinh thần',
        effect: { cashDelta: 45_000, arpuMultiplier: 1.1, moraleDelta: -6 },
      },
      {
        id: 'standard_plan_only',
        label: 'Từ chối tùy chỉnh, chỉ bán gói tiêu chuẩn',
        description: 'Giữ kiến trúc sản phẩm sạch và bảo toàn năng lượng đội ngũ.',
        impactHint: '+4 Chất lượng SP, +3 Tinh thần',
        effect: { productDelta: 4, moraleDelta: 3 },
      },
    ],
  },
  {
    id: 'cloud_bill_spike',
    title: 'Hạ tầng Cloud tăng giá đột biến',
    category: 'Nội bộ',
    description:
      'Lưu lượng tăng và biểu giá GPU/Server mới khiến chi phí vận hành hàng quý đội lên.',
    choices: [
      {
        id: 'absorb_cost',
        label: 'Chấp nhận trả thêm để giữ tốc độ tối đa',
        description: 'Trải nghiệm người dùng mượt mà giúp giữ chân khách tốt hơn.',
        impactHint: '+$18K Chi phí quý, +5% Người dùng',
        effect: { burnDelta: 18_000, usersMultiplier: 1.05 },
      },
      {
        id: 'migrate_optimize',
        label: 'Dành thời gian tối ưu kiến trúc server',
        description: 'Giảm chi phí nền dài hạn nhưng tạm thời chậm tiến độ tính năng.',
        impactHint: '-$6K Burn nền, -3 Chất lượng SP, -4 Tinh thần',
        effect: { baseBurnDelta: -6_000, productDelta: -3, moraleDelta: -4 },
      },
    ],
  },
  {
    id: 'viral_community',
    title: 'Sản phẩm bất ngờ viral trên cộng đồng Tech',
    category: 'Thị trường',
    description:
      'Một bài đánh giá chuyên sâu kéo hàng trăm lượt đăng ký dùng thử đổ về trong 48 giờ.',
    choices: [
      {
        id: 'scale_onboarding',
        label: 'Bơm ngân sách hỗ trợ & mở rộng server',
        description: 'Tối đa hóa chuyển đổi người dùng mới thành khách trả phí.',
        impactHint: '+30% Người dùng, +$15K Chi phí quý',
        effect: { usersMultiplier: 1.3, burnDelta: 15_000 },
      },
      {
        id: 'organic_capture',
        label: 'Để tăng trưởng tự nhiên với hệ thống hiện tại',
        description: 'Không tốn thêm chi phí nhưng một số người dùng rời bỏ vì tải chậm.',
        impactHint: '+14% Người dùng, -2 Chất lượng SP',
        effect: { usersMultiplier: 1.14, productDelta: -2 },
      },
    ],
  },
  {
    id: 'key_engineer_poached',
    title: 'Nhân sự kỹ thuật chủ chốt bị săn đón',
    category: 'Nội bộ',
    description:
      'Big Tech đưa ra lời mời lương gấp đôi cho Tech Lead đang nắm toàn bộ kiến trúc hệ thống.',
    choices: [
      {
        id: 'counter_offer',
        label: 'Tăng lương giữ người bằng mọi giá',
        description: 'Bảo toàn chất lượng kỹ thuật nhưng chi phí cố định hàng quý tăng lên.',
        impactHint: '+$8K Burn nền, +6 Tinh thần',
        effect: { baseBurnDelta: 8_000, moraleDelta: 6 },
      },
      {
        id: 'promote_internal',
        label: 'Để nhân sự rời đi và đôn người nội bộ',
        description: 'Giữ vững kỷ luật tài chính nhưng sản phẩm và tinh thần bị ảnh hưởng.',
        impactHint: '-6 Chất lượng SP, -8 Tinh thần',
        effect: { productDelta: -6, moraleDelta: -8 },
      },
    ],
  },
  {
    id: 'security_audit',
    title: 'Yêu cầu kiểm toán bảo mật SOC2',
    category: 'Khách hàng',
    description:
      'Nhiều khách hàng lớn yêu cầu chứng chỉ bảo mật trước khi gia hạn hợp đồng năm.',
    choices: [
      {
        id: 'fast_track_soc2',
        label: 'Thuê đơn vị kiểm toán làm nhanh trong quý',
        description: 'Mở khóa tệp khách hàng cao cấp và nâng tầm uy tín sản phẩm.',
        impactHint: '+$22K Chi phí quý, +6 Chất lượng SP, +8% ARPU',
        effect: { burnDelta: 22_000, productDelta: 6, arpuMultiplier: 1.08 },
      },
      {
        id: 'delay_audit',
        label: 'Tạm hoãn sang năm sau',
        description: 'Tiết kiệm tiền mặt ngắn hạn nhưng mất một số khách hàng lớn.',
        impactHint: '-6% Người dùng',
        effect: { usersMultiplier: 0.94 },
      },
    ],
  },
  {
    id: 'strategic_partnership',
    title: 'Đề nghị tích hợp từ nền tảng đối tác',
    category: 'Thị trường',
    description:
      'Một nền tảng SaaS phổ biến mời tích hợp app lên chợ ứng dụng với lượng truy cập lớn.',
    choices: [
      {
        id: 'build_integration',
        label: 'Dồn lực xây dựng plugin tích hợp',
        description: 'Chi phí phát triển tăng nhẹ nhưng mở ra kênh tăng trưởng mới.',
        impactHint: '+$10K Chi phí quý, +18% Người dùng, +3 Chất lượng SP',
        effect: { burnDelta: 10_000, usersMultiplier: 1.18, productDelta: 3 },
      },
      {
        id: 'pass_integration',
        label: 'Từ chối để giữ lộ trình sản phẩm gốc',
        description: 'Không phân tán nguồn lực, đội ngũ tập trung tối đa vào khách hiện tại.',
        impactHint: '+4 Tinh thần',
        effect: { moraleDelta: 4 },
      },
    ],
  },
  {
    id: 'pr_crisis_bug',
    title: 'Sự cố gián đoạn dịch vụ 4 giờ',
    category: 'Khách hàng',
    description:
      'Lỗi cấu hình database khiến hệ thống gián đoạn trong giờ cao điểm làm khách hàng phàn nàn.',
    choices: [
      {
        id: 'public_postmortem_credit',
        label: 'Xin lỗi công khai và đền bù credit tháng',
        description: 'Tốn doanh thu ngắn hạn nhưng củng cố niềm tin và sự minh bạch.',
        impactHint: '-10% Doanh thu quý, +4 Chất lượng SP, +2 Tinh thần',
        effect: { revenueMultiplier: 0.9, productDelta: 4, moraleDelta: 2 },
      },
      {
        id: 'silent_fix',
        label: 'Âm thầm khắc phục và không đền bù',
        description: 'Giữ nguyên doanh thu quý nhưng một lượng khách hàng rời bỏ.',
        impactHint: '-10% Người dùng, -5 Tinh thần',
        effect: { usersMultiplier: 0.9, moraleDelta: -5 },
      },
    ],
  },
  {
    id: 'ai_productivity_boom',
    title: 'Ứng dụng công cụ AI nội bộ hiệu quả',
    category: 'Nội bộ',
    description:
      'Quy trình làm việc mới giúp đội ngũ tự động hóa kiểm thử và chăm sóc khách hàng.',
    choices: [
      {
        id: 'reinvest_speed',
        label: 'Dồn thời gian dư để cải tiến sản phẩm',
        description: 'Nâng chất lượng sản phẩm rõ rệt mà không tốn thêm ngân sách.',
        impactHint: '+7 Chất lượng SP, +4 Tinh thần',
        effect: { productDelta: 7, moraleDelta: 4 },
      },
      {
        id: 'cut_contractor_cost',
        label: 'Cắt giảm thuê ngoài để hạ chi phí nền',
        description: 'Giảm áp lực đốt tiền hàng quý ngay lập tức.',
        impactHint: '-$8K Burn nền, +2 Tinh thần',
        effect: { baseBurnDelta: -8_000, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'bridge_round_offer',
    title: 'Đề nghị vòng gọi vốn cầu nối (Bridge Round)',
    category: 'Thị trường',
    description:
      'Nhà đầu tư cũ đề nghị rót thêm vốn cầu nối nhanh gọn trước khi bước vào vòng gọi vốn lớn.',
    choices: [
      {
        id: 'accept_bridge',
        label: 'Nhận vốn cầu nối để tăng đệm an toàn',
        description: 'Tăng ngay tiền mặt và bội số định giá nhưng pha loãng thêm cổ phần.',
        impactHint: '+$120K Tiền mặt, -6% Cổ phần, +0.3x Định giá',
        effect: {
          cashDelta: 120_000,
          equityDelta: -6,
          valuationMultiplierDelta: 0.3,
        },
      },
      {
        id: 'bootstrap_discipline',
        label: 'Từ chối để giữ tối đa cổ phần sáng lập',
        description: 'Đội ngũ tự tin vào dòng tiền hiện tại, tinh thần tự chủ tăng cao.',
        impactHint: '+5 Tinh thần, -$15K Tiền mặt tối ưu',
        effect: { moraleDelta: 5, cashDelta: -15_000 },
      },
    ],
  },
  {
    id: 'regulatory_compliance_wave',
    title: 'Siết chặt quy định tuân thủ & pháp lý',
    category: 'Khách hàng',
    description:
      'Cơ quan quản lý ban hành tiêu chuẩn dữ liệu mới cho các nền tảng số.',
    choices: [
      {
        id: 'invest_compliance',
        label: 'Đầu tư chuẩn hóa pháp lý & quy trình',
        description: 'Tăng chi phí quý nhưng nâng độ tin cậy và định giá doanh nghiệp.',
        impactHint: '+$18K Chi phí quý, +6 Chất lượng SP, +0.4x Định giá',
        effect: {
          burnDelta: 18_000,
          productDelta: 6,
          valuationMultiplierDelta: 0.4,
        },
      },
      {
        id: 'narrow_scope',
        label: 'Thu hẹp phạm vi tính năng nhạy cảm',
        description: 'Không tốn chi phí tuân thủ nhưng mất một nhóm khách hàng.',
        impactHint: '-10% Người dùng, -4 Tinh thần',
        effect: { usersMultiplier: 0.9, moraleDelta: -4 },
      },
    ],
  },
  {
    id: 'payment_supply_disruption',
    title: 'Biến động đối tác vận hành & thanh toán',
    category: 'Đối thủ',
    description:
      'Đối tác cổng thanh toán/vận chuyển tăng phí đột ngột khiến trải nghiệm đơn hàng bị nghẽn.',
    choices: [
      {
        id: 'premium_partner',
        label: 'Chuyển sang đối tác hạ tầng cao cấp',
        description: 'Chi phí quý tăng nhẹ nhưng nâng tỷ lệ chốt đơn và ARPU.',
        impactHint: '+$14K Chi phí quý, +5% ARPU',
        effect: { burnDelta: 14_000, arpuMultiplier: 1.05 },
      },
      {
        id: 'absorb_delay',
        label: 'Giữ đối tác cũ để bảo toàn tiền mặt',
        description: 'Doanh thu quý chịu ảnh hưởng do gián đoạn xử lý giao dịch.',
        impactHint: '-12% Doanh thu quý, -5 Tinh thần',
        effect: { revenueMultiplier: 0.88, moraleDelta: -5 },
      },
    ],
  },
  {
    id: 'strategic_investor_buyin',
    title: 'Quỹ chiến lược đề nghị mua cổ phần sớm',
    category: 'Thị trường',
    description:
      'Một quỹ đầu tư chiến lược muốn tham gia sớm để mở rộng mạng lưới đối tác cho bạn.',
    choices: [
      {
        id: 'take_strategic_stake',
        label: 'Chấp nhận đầu tư chiến lược',
        description: 'Bơm tiền mặt lớn và nâng bội số định giá, đổi lại giảm cổ phần.',
        impactHint: '+$180K Tiền mặt, -8% Cổ phần, +0.6x Định giá, +4 Tinh thần',
        effect: {
          cashDelta: 180_000,
          equityDelta: -8,
          valuationMultiplierDelta: 0.6,
          moraleDelta: 4,
        },
      },
      {
        id: 'stay_independent',
        label: 'Từ chối để giữ quyền tự quyết 100%',
        description: 'Dồn toàn lực cải tiến sản phẩm cốt lõi.',
        impactHint: '+3 Chất lượng SP',
        effect: { productDelta: 3 },
      },
    ],
  },
  {
    id: 'ai_viral_spike',
    title: 'Cơn sốt AI / Viral đột biến',
    category: 'Thị trường',
    description:
      'Làn sóng người dùng đổ xô tìm kiếm giải pháp AI tăng gấp nhiều lần chỉ trong một đêm.',
    choices: [
      {
        id: 'ride_viral_wave',
        label: 'Mở cửa đón toàn bộ lưu lượng đổ về',
        description:
          'Nếu Chất lượng SP >= 60 sẽ bứt phá người dùng; dưới 60 hệ thống có nguy cơ sập!',
        impactHint: 'SP >= 60: +40% Users, +15% DT | SP < 60: Sập hệ thống (-18% Users, -8 Tinh thần)',
        effect: {
          usersMultiplier: 1.4,
          revenueMultiplier: 1.15,
          crashIfLowProduct: {
            threshold: 60,
            usersMultiplier: 0.82,
            moraleDelta: -8,
            productDelta: -4,
          },
        },
      },
      {
        id: 'waitlist_throttle',
        label: 'Giới hạn lượt vào qua Waitlist an toàn',
        description: 'Giữ hệ thống ổn định và thu thập danh sách khách hàng tiềm năng.',
        impactHint: '+12% Người dùng, +2 Chất lượng SP',
        effect: { usersMultiplier: 1.12, productDelta: 2 },
      },
    ],
  },
  {
    id: 'burn_rate_audit',
    title: 'Thanh tra & Kiểm toán đột xuất',
    category: 'Nội bộ',
    description:
      'Hội đồng cố vấn yêu cầu giải trình chi phí đốt tiền cao bất thường và siết quy trình chi tiêu.',
    choices: [
      {
        id: 'accept_restructure',
        label: 'Chấp nhận tái cấu trúc chi phí ngay',
        description: 'Hạ mạnh chi phí nền và tăng tính minh bạch tài chính.',
        impactHint: '-$10K Burn nền, -5 Tinh thần, +$12K Phí kiểm toán',
        effect: { baseBurnDelta: -10_000, burnDelta: 12_000, moraleDelta: -5 },
      },
      {
        id: 'defend_growth_spend',
        label: 'Bảo vệ ngân sách tăng trưởng hiện tại',
        description: 'Giữ nguyên đội ngũ và tốc độ chi tiêu nhưng chịu áp lực từ cổ đông.',
        impactHint: '+$18K Chi phí quý, -3 Tinh thần',
        effect: { burnDelta: 18_000, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'midgame_acquisition_offer',
    title: 'Đề nghị mua lại công ty (Acquisition Offer)',
    category: 'Khách hàng',
    description:
      'Một tập đoàn công nghệ khu vực gửi thư đề nghị mua lại toàn bộ startup của bạn ngay trong quý này.',
    choices: [
      {
        id: 'accept_early_exit',
        label: 'Chấp nhận bán công ty & Chốt lời ngay',
        description:
          'Kết thúc hành trình ngay với trạng thái M&A (Acquired) và ghi nhận định giá hiện tại.',
        impactHint: 'Kết thúc ván ngay · Trạng thái M&A (Acquired)',
        effect: { immediateExitTier: 'acquisition', valuationMultiplierDelta: 0.5 },
      },
      {
        id: 'decline_keep_building',
        label: 'Từ chối bán — Tiếp tục hành trình kỳ lân',
        description: 'Đội ngũ phấn khích vì được định giá cao và tiếp tục chinh phục IPO.',
        impactHint: '+6 Tinh thần, +0.3x Bội số định giá',
        effect: { moraleDelta: 6, valuationMultiplierDelta: 0.3 },
      },
    ],
  },
];

export interface EventPickContext {
  quarter?: number;
  lastQuarterBurn?: number;
  valuation?: number;
  cash?: number;
  revenue?: number;
  difficulty?: DifficultyLevel;
  executives?: Executive[];
  competitors?: Competitor[];
  morale?: number;
}

export function buildPoachingEvent(
  exec: Executive,
  rival: Competitor,
  morale: number,
): MarketEvent {
  const odds = Math.round(Math.max(15, Math.min(95, morale)));
  return {
    id: 'c_level_poaching',
    title: `Đối thủ ${rival.name} săn đón ${exec.role} ${exec.name}`,
    category: 'Nội bộ',
    description: `${rival.name} gửi lời mời đãi ngộ hậu hĩnh để lôi kéo ${exec.role} ${exec.name} (Trung thành: ${exec.loyalty}/100). Nếu để mất người, đối thủ sẽ mạnh lên rõ rệt.`,
    choices: [
      {
        id: 'poach_counter_offer',
        label: 'Tăng lương +20% & thưởng 1% ESOP để giữ người',
        description: `Giữ lại ${exec.role} ${exec.name} ngay lập tức bằng đãi ngộ tài chính.`,
        impactHint: '+20% lương C-Level, -1% Cổ phần, +25 Trung thành',
        effect: {
          equityDelta: -1,
          poachResolution: {
            executiveId: exec.id,
            competitorId: rival.id,
            mode: 'counter_offer',
          },
        },
      },
      {
        id: 'poach_vision',
        label: 'Thuyết phục bằng tầm nhìn sứ mệnh',
        description: `Dùng uy tín lãnh đạo & tinh thần đội ngũ để giữ ${exec.name} không tốn cổ phần.`,
        impactHint: `Tỷ lệ thành công ${odds}% (theo Morale) · Nếu thất bại: mất ${exec.role} sang ${rival.name}`,
        effect: {
          poachResolution: {
            executiveId: exec.id,
            competitorId: rival.id,
            mode: 'vision_persuade',
          },
        },
      },
      {
        id: 'poach_let_go',
        label: 'Chấp nhận mất người để giữ kỷ luật chi phí',
        description: `Để ${exec.name} rời đi và tự tái cơ cấu vị trí ${exec.role}.`,
        impactHint: `Mất ${exec.role}, ${rival.name} tăng +15% Doanh thu & +6 SP`,
        effect: {
          poachResolution: {
            executiveId: exec.id,
            competitorId: rival.id,
            mode: 'let_go',
          },
        },
      },
    ],
  };
}

export function buildCLevelConflictEvent(
  cto: Executive,
  cmo: Executive,
): MarketEvent {
  return {
    id: 'c_level_conflict',
    title: 'Mâu thuẫn định hướng giữa CTO & CMO',
    category: 'Nội bộ',
    description: `CTO ${cto.name} muốn đóng băng chiến dịch quảng bá để xử lý nợ kỹ thuật, trong khi CMO ${cmo.name} đòi dồn ngân sách chiếm lĩnh thị phần ngay.`,
    choices: [
      {
        id: 'side_with_cto',
        label: `Ủng hộ CTO ${cto.name} — Ưu tiên chất lượng sản phẩm`,
        description: 'Tập trung nâng cao độ ổn định và chiều sâu kỹ thuật trong quý này.',
        impactHint: '+8 Chất lượng SP, +14 Trung thành CTO, -14 Trung thành CMO',
        effect: {
          productDelta: 8,
          executiveLoyaltyDeltas: { CTO: 14, CMO: -14 },
        },
      },
      {
        id: 'side_with_cmo',
        label: `Ủng hộ CMO ${cmo.name} — Đốt ngân sách tăng trưởng nóng`,
        description: 'Đẩy mạnh chuyển đổi người dùng mới chấp nhận áp lực lên hạ tầng.',
        impactHint: '+22% Người dùng, +$15K Chi phí quý, +14 Trung thành CMO, -14 Trung thành CTO',
        effect: {
          usersMultiplier: 1.22,
          burnDelta: 15_000,
          executiveLoyaltyDeltas: { CMO: 14, CTO: -14 },
        },
      },
    ],
  };
}

export function buildConsequenceEvent(
  consequence: PendingConsequence,
  competitors: Competitor[],
  difficulty: DifficultyLevel = 'standard',
): MarketEvent {
  const causalLink = `Hệ quả từ Quý ${consequence.sourceQuarter}: ${consequence.sourceLabel}`;
  const rival =
    competitors.find((c) => c.id === consequence.rivalId && !c.isAcquired) ??
    competitors.find((c) => !c.isAcquired);

  switch (consequence.id) {
    case 'consequence_regulatory_crackdown':
      return {
        id: 'consequence_regulatory_crackdown',
        title: 'Hậu kiểm Pháp lý & Dữ liệu từ cơ quan quản lý',
        category: 'Khách hàng',
        causalLink,
        description:
          'Cơ quan chức năng mở đợt rà soát hồ sơ tuân thủ sau chiến dịch tăng trưởng lách luật / khai thác dữ liệu trước đó.',
        choices: [
          {
            id: 'settle_compliance',
            label: 'Nộp phạt hành chính & chuẩn hóa quy trình ngay',
            description: 'Dứt điểm rủi ro pháp lý để giữ uy tín dài hạn.',
            impactHint: '-$65K Tiền mặt, +3 Chất lượng SP, -3 Tinh thần',
            effect: { cashDelta: -65_000, productDelta: 3, moraleDelta: -3 },
          },
          {
            id: 'contest_audit',
            label: 'Thuê luật sư kháng nghị & thu hẹp tính năng nhạy cảm',
            description: 'Giảm tiền phạt nhưng làm gián đoạn tăng trưởng người dùng.',
            impactHint: '+$25K Chi phí quý, -14% Người dùng, -6 Tinh thần',
            effect: {
              burnDelta: 25_000,
              usersMultiplier: 0.86,
              moraleDelta: -6,
            },
          },
        ],
      };

    case 'consequence_viral_backlash':
      return {
        id: 'consequence_viral_backlash',
        title: 'Làn sóng Phản ứng Cộng đồng hậu Viral',
        category: 'Thị trường',
        causalLink,
        description:
          'Người dùng mới phàn nàn về chiến thuật mời gọi "vùng xám" / phát ngôn gây tranh cãi trước đây.',
        choices: [
          {
            id: 'public_apology_cleanup',
            label: 'Công khai xin lỗi & tặng gói ưu đãi giữ chân',
            description: 'Giảm doanh thu ngắn hạn nhưng phục hồi niềm tin.',
            impactHint: '-12% Doanh thu quý, +4 Tinh thần',
            effect: { revenueMultiplier: 0.88, moraleDelta: 4 },
          },
          {
            id: 'ignore_backlash',
            label: 'Phớt lờ dư luận, tập trung chạy tiếp phễu tăng trưởng',
            description: 'Không tốn tiền mặt nhưng tỷ lệ rời bỏ tăng cao.',
            impactHint: '-16% Người dùng, -8 Tinh thần',
            effect: { usersMultiplier: 0.84, moraleDelta: -8 },
          },
        ],
      };

    case 'consequence_ai_breakthrough_reward':
      return {
        id: 'consequence_ai_breakthrough_reward',
        title: 'Hợp đồng Bản quyền Lõi AI Thế hệ mới',
        category: 'Khách hàng',
        causalLink,
        description:
          'Thành quả từ cú đặt cược Lõi AI trước đó thu hút hai đối tác lớn muốn mua bản quyền tích hợp.',
        choices: [
          {
            id: 'license_upfront',
            label: 'Nhận phí bản quyền trả trước 1 lần',
            description: 'Bơm ngay lượng tiền mặt lớn và nâng bội số định giá.',
            impactHint: '+$140K Tiền mặt, +0.4x Định giá',
            effect: { cashDelta: 140_000, valuationMultiplierDelta: 0.4 },
          },
          {
            id: 'recurring_oem',
            label: 'Ký chia sẻ doanh thu định kỳ (OEM)',
            description: 'Tăng ARPU dài hạn và thu hút thêm người dùng B2B.',
            impactHint: '+15% ARPU, +10% Người dùng',
            effect: { arpuMultiplier: 1.15, usersMultiplier: 1.1 },
          },
        ],
      };

    case 'consequence_distressed_buyout': {
      const buyerName = rival?.name ?? 'Tập đoàn dẫn đầu';
      const discountFactor = difficulty === 'hard' ? 0.68 : 0.78;
      const discountPct = Math.round((1 - discountFactor) * 100);
      return {
        id: 'consequence_distressed_buyout',
        title: `${buyerName} gửi đề nghị thâu tóm giá thấp`,
        category: 'Đối thủ',
        causalLink,
        description: `Nhận thấy quỹ tiền mặt hoặc tinh thần của bạn đang suy yếu, ${buyerName} (${rival?.personality === 'deep_pocket' ? 'Giàu vốn' : 'Đối thủ lớn'}) đề nghị mua lại công ty ngay với mức chiết khấu -${discountPct}%.`,
        choices: [
          {
            id: 'accept_distressed_exit',
            label: `Chấp nhận bán lại (-${discountPct}% định giá) để chốt thoái vốn`,
            description: `Kết thúc ván ngay với trạng thái M&A (Acquired) ở mức ${Math.round(discountFactor * 100)}% định giá hiện tại.`,
            impactHint: `Kết thúc ván ngay · M&A (-${discountPct}% định giá)`,
            effect: {
              immediateExitTier: 'acquisition',
              exitValuationDiscount: discountFactor,
            },
          },
          {
            id: 'reject_distressed_offer',
            label: 'Từ chối bán rẻ — Tự lực tái cấu trúc',
            description: 'Đội ngũ quyết tâm chiến đấu độc lập, tinh thần tăng nhẹ.',
            impactHint: '+5 Tinh thần, +0.2x Định giá',
            effect: { moraleDelta: 5, valuationMultiplierDelta: 0.2 },
          },
        ],
      };
    }

    case 'consequence_layoff_exodus':
      return {
        id: 'consequence_layoff_exodus',
        title: 'Làn sóng Nghỉ việc Dây chuyền hậu Sa thải',
        category: 'Nội bộ',
        causalLink,
        description:
          'Sau đợt cắt giảm nhân sự sốc khi tinh thần đội ngũ chưa hồi phục, nhiều kỹ sư và quản lý chủ chốt nộp đơn xin nghỉ hàng loạt.',
        choices: [
          {
            id: 'retention_bonus_package',
            label: 'Chi gói thưởng giữ chân khẩn cấp',
            description: 'Tốn tiền mặt ngay để ổn định bộ máy và ngăn sụt giảm chất lượng sản phẩm.',
            impactHint: '-$40K Tiền mặt, +12 Tinh thần',
            effect: { cashDelta: -40_000, moraleDelta: 12 },
          },
          {
            id: 'accept_talent_drain',
            label: 'Chấp nhận thiếu hụt nhân sự & thu hẹp roadmap',
            description: 'Bảo toàn tiền mặt nhưng tốc độ sản phẩm và giữ chân khách bị ảnh hưởng.',
            impactHint: '-8 Chất lượng SP, -10% Người dùng, -6 Tinh thần',
            effect: {
              productDelta: -8,
              usersMultiplier: 0.9,
              moraleDelta: -6,
            },
          },
        ],
      };

    case 'consequence_tech_debt_outage':
      return {
        id: 'consequence_tech_debt_outage',
        title: 'Sự cố Hệ thống Nghiêm trọng do Nợ Kỹ thuật',
        category: 'Khách hàng',
        causalLink,
        description:
          'Nợ kỹ thuật tích tụ quá lâu khiến cụm máy chủ quá tải và phát sinh lỗi dữ liệu diện rộng.',
        choices: [
          {
            id: 'emergency_refactor_freeze',
            label: 'Đóng băng tính năng & thuê chuyên gia xử lý gấp',
            description: 'Tốn chi phí khẩn cấp trong quý nhưng vá dứt điểm lỗ hổng kỹ thuật.',
            impactHint: '+$28K Chi phí quý, +6 Chất lượng SP, -4 Tinh thần',
            effect: { burnDelta: 28_000, productDelta: 6, moraleDelta: -4 },
          },
          {
            id: 'patch_and_pray',
            label: 'Vá tạm thời để giữ nhịp chạy tăng trưởng',
            description: 'Không tốn thêm chi phí quý nhưng nhiều khách hàng mất kiên nhẫn rời bỏ.',
            impactHint: '-14% Người dùng, -6 Chất lượng SP, -6 Tinh thần',
            effect: {
              usersMultiplier: 0.86,
              productDelta: -6,
              moraleDelta: -6,
            },
          },
        ],
      };
  }
}

export function pickMarketEvent(
  seenEventIds: string[],
  preferredCategories: EventCategory[] = [],
  rng: () => number = Math.random,
  context: EventPickContext = {},
): { event: MarketEvent; nextSeenIds: string[] } {
  const isEligible = (e: MarketEvent) => {
    if (e.id === 'midgame_acquisition_offer') {
      return (context.quarter ?? 1) >= 6 && (context.valuation ?? 0) >= 2_500_000;
    }
    if (e.id === 'burn_rate_audit') {
      return (context.lastQuarterBurn ?? 0) >= 85_000;
    }
    return true;
  };

  const eligibleAll = MARKET_EVENTS.filter(isEligible);
  const executives = context.executives ?? [];
  const activeRivals = (context.competitors ?? []).filter((c) => !c.isAcquired);

  let poachingEvent: MarketEvent | null = null;
  let urgentPoaching = false;
  if (executives.length > 0 && activeRivals.length > 0) {
    const lowestLoyaltyExec = executives.reduce((min, cur) =>
      cur.loyalty < min.loyalty ? cur : min,
    );
    const topRival = activeRivals.reduce((max, cur) =>
      cur.valuation > max.valuation ? cur : max,
    );
    const isVulnerable =
      lowestLoyaltyExec.loyalty < 45 ||
      topRival.valuation > (context.valuation ?? 0);

    if (isVulnerable) {
      urgentPoaching = lowestLoyaltyExec.loyalty < 45;
      if (urgentPoaching || !seenEventIds.includes('c_level_poaching')) {
        poachingEvent = buildPoachingEvent(
          lowestLoyaltyExec,
          topRival,
          context.morale ?? 70,
        );
      }
    }
  }

  if (urgentPoaching && poachingEvent && rng() < 0.65) {
    return {
      event: poachingEvent,
      nextSeenIds: seenEventIds.includes(poachingEvent.id)
        ? seenEventIds
        : [...seenEventIds, poachingEvent.id],
    };
  }

  const cto = executives.find((e) => e.role === 'CTO');
  const cmo = executives.find((e) => e.role === 'CMO');
  const conflictEvent =
    cto && cmo && !seenEventIds.includes('c_level_conflict')
      ? buildCLevelConflictEvent(cto, cmo)
      : null;

  if (poachingEvent) eligibleAll.push(poachingEvent);
  if (conflictEvent) eligibleAll.push(conflictEvent);

  const quarter = context.quarter ?? 1;
  if (quarter >= 3 && activeRivals.length > 0) {
    const auctionCtx = {
      quarter,
      valuation: context.valuation ?? 500_000,
      cash: context.cash ?? 200_000,
      revenue: context.revenue ?? 30_000,
      competitors: context.competitors ?? [],
      difficulty: context.difficulty ?? 'standard',
    };
    eligibleAll.push(buildAuctionEvent('strategic_contract', auctionCtx, rng));
    if (quarter >= 4 && activeRivals.length >= 2) {
      eligibleAll.push(buildAuctionEvent('distressed_ma', auctionCtx, rng));
    }
    if (quarter >= 5 && (context.valuation ?? 0) >= 800_000) {
      eligibleAll.push(buildAuctionEvent('hostile_takeover', auctionCtx, rng));
    }
  }

  const unseen = eligibleAll.filter((e) => !seenEventIds.includes(e.id));
  const basePool = unseen.length > 0 ? unseen : eligibleAll;

  const preferredPool =
    preferredCategories.length > 0
      ? basePool.filter((e) => preferredCategories.includes(e.category))
      : [];

  const usePreferred = preferredPool.length > 0 && rng() < 0.6;
  const pool = usePreferred ? preferredPool : basePool;
  const index = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  const chosen = pool[index];
  const nextSeenIds =
    unseen.length > 0 ? [...seenEventIds, chosen.id] : [chosen.id];

  return { event: chosen, nextSeenIds };
}
