import { buildAuctionEvent } from './auction.js';
import type {
  Competitor,
  DifficultyLevel,
  EventCategory,
  Executive,
  IndustryId,
  MarketEvent,
  PendingConsequence,
} from './types.js';

export const INDUSTRY_EVENTS: MarketEvent[] = [
  // FinTech (4)
  {
    id: 'fintech_sbv_sandbox',
    title: 'Thử nghiệm Sandbox Ngân hàng Nhà nước',
    category: 'Thị trường',
    industryFilter: ['fintech'],
    description:
      'Cơ quan quản lý mở đợt xét duyệt cơ chế Sandbox cho sản phẩm thanh toán & tín dụng số mới.',
    choices: [
      {
        id: 'apply_sandbox_license',
        label: 'Nộp hồ sơ Sandbox & chuẩn hóa hạ tầng KYC',
        description: 'Tốn chi phí tuân thủ nhưng mở khóa niềm tin từ đối tác tài chính lớn.',
        impactHint: '+$8K Chi phí quý, +7 Chất lượng SP, +5% ARPU, +0.3x Định giá',
        effect: {
          burnDelta: 8_000,
          productDelta: 7,
          arpuMultiplier: 1.05,
          valuationMultiplierDelta: 0.3,
        },
      },
      {
        id: 'skip_sandbox_wait',
        label: 'Giữ mô hình hiện tại, quan sát thị trường',
        description: 'Tiết kiệm chi phí quý nhưng tăng trưởng khách hàng mới chậm lại nhẹ.',
        impactHint: '+3 Tinh thần, -2% Người dùng',
        effect: { moraleDelta: 3, usersMultiplier: 0.98 },
      },
      {
        id: 'sandbox_b2b_pilot',
        label: 'Liên kết thí điểm với 1 ví đối tác có sẵn giấy phép',
        description: 'Tốn nhẹ chi phí tích hợp để ra mắt nhanh không cần chờ hồ sơ riêng.',
        impactHint: '+$4K Chi phí quý, +9% Người dùng, +5 Chất lượng SP',
        effect: { burnDelta: 4_000, usersMultiplier: 1.09, productDelta: 5 },
      },
    ],
  },
  {
    id: 'fintech_fraud_ring',
    title: 'Phát hiện đường dây gian lận giao dịch',
    category: 'Khách hàng',
    industryFilter: ['fintech'],
    description:
      'Hệ thống cảnh báo phát hiện nhóm tài khoản giả mạo lợi dụng kẽ hở hoàn tiền trong đêm.',
    choices: [
      {
        id: 'freeze_and_compensate',
        label: 'Khóa luồng rủi ro & đền bù 100% khách bị ảnh hưởng',
        description: 'Chịu thiệt hại tiền mặt ngắn hạn để bảo vệ uy tín an toàn tài chính.',
        impactHint: '-$8K Tiền mặt, +5 Chất lượng SP, +2 Tinh thần',
        effect: { cashDelta: -8_000, productDelta: 5, moraleDelta: 2 },
      },
      {
        id: 'tighten_manual_review',
        label: 'Siết duyệt thủ công toàn bộ giao dịch lớn',
        description: 'Chặn thất thoát tiền mặt nhưng trải nghiệm chậm khiến một số người dùng rời bỏ.',
        impactHint: '-7% Người dùng, -4 Tinh thần',
        effect: { usersMultiplier: 0.93, moraleDelta: -4 },
      },
      {
        id: 'deploy_ai_fraud_shield',
        label: 'Mua gấp bộ lọc AI chống gian lận theo thời gian thực',
        description: 'Tốn chi phí quý vừa phải nhưng nâng cao độ an toàn và giá trị giao dịch.',
        impactHint: '+$6K Chi phí quý, +5 Chất lượng SP, +3% ARPU',
        effect: { burnDelta: 6_000, productDelta: 5, arpuMultiplier: 1.03 },
      },
    ],
  },
  {
    id: 'fintech_bank_partnership',
    title: 'Ngân hàng thương mại mời liên kết API',
    category: 'Khách hàng',
    industryFilter: ['fintech'],
    description:
      'Một ngân hàng top đầu đề nghị tích hợp trực tiếp ví và cổng thu hộ cho tệp khách SME.',
    choices: [
      {
        id: 'co_brand_integration',
        label: 'Ký tích hợp API đồng thương hiệu',
        description: 'Chi phí triển khai vừa phải nhưng tăng mạnh ARPU và tệp người dùng chất lượng.',
        impactHint: '+$8K Chi phí quý, +8% ARPU, +10% Người dùng',
        effect: {
          burnDelta: 8_000,
          arpuMultiplier: 1.08,
          usersMultiplier: 1.1,
        },
      },
      {
        id: 'standard_gateway_only',
        label: 'Chỉ cung cấp kết nối chuẩn không tùy biến',
        description: 'Thu phí kết nối gọn nhẹ và giữ lộ trình sản phẩm độc lập.',
        impactHint: '+$12K Tiền mặt, +2 Tinh thần',
        effect: { cashDelta: 12_000, moraleDelta: 2 },
      },
      {
        id: 'revenue_share_white_label',
        label: 'Đề xuất gói White-Label chia sẻ doanh thu',
        description: 'Không tốn chi phí tích hợp trước, mở rộng nhanh tệp khách lớn và nâng định giá.',
        impactHint: '+12% Người dùng, +3% ARPU, +0.2x Định giá',
        effect: {
          usersMultiplier: 1.12,
          arpuMultiplier: 1.03,
          valuationMultiplierDelta: 0.2,
        },
      },
    ],
  },
  {
    id: 'fintech_interest_rate_shift',
    title: 'Biến động lãi suất & biên phí thanh toán',
    category: 'Thị trường',
    industryFilter: ['fintech'],
    description:
      'Mặt bằng lãi suất liên ngân hàng thay đổi khiến biên phí giao dịch và chi phí vốn lưu động biến động.',
    choices: [
      {
        id: 'reprice_merchant_tier',
        label: 'Điều chỉnh biểu phí bậc thang theo khối lượng',
        description: 'Cải thiện doanh thu trên mỗi khách nhưng một phần khách nhỏ giảm tần suất.',
        impactHint: '+6% ARPU, -3% Người dùng',
        effect: { arpuMultiplier: 1.06, usersMultiplier: 0.97 },
      },
      {
        id: 'subsidize_merchant_fee',
        label: 'Trợ giá giữ nguyên phí cho đối tác SME',
        description: 'Tốn nhẹ ngân sách hỗ trợ nhưng giữ chân và mở rộng tệp khách hàng trung thành.',
        impactHint: '+$6K Chi phí quý, +4% Người dùng, +3 Tinh thần',
        effect: { burnDelta: 6_000, usersMultiplier: 1.04, moraleDelta: 3 },
      },
      {
        id: 'launch_float_yield_treasury',
        label: 'Tối ưu dòng tiền nhàn rỗi & thu phí rút nhanh',
        description: 'Tăng dòng tiền mặt và doanh thu trên mỗi khách ngay trong quý.',
        impactHint: '+$12K Tiền mặt, +7% ARPU, -1 Tinh thần',
        effect: { cashDelta: 12_000, arpuMultiplier: 1.07, moraleDelta: -1 },
      },
    ],
  },

  // SaaS / AI (4)
  {
    id: 'saas_llm_api_price_cut',
    title: 'Nhà cung cấp LLM giảm giá API 50%',
    category: 'Nội bộ',
    industryFilter: ['saas_ai'],
    description:
      'Chi phí suy luận AI giảm mạnh nhờ thế hệ mô hình mới tối ưu hơn.',
    choices: [
      {
        id: 'pass_savings_to_burn',
        label: 'Giữ nguyên giá bán, tối ưu chi phí nền',
        description: 'Cải thiện nhẹ chi phí vận hành cố định.',
        impactHint: '-$2K Burn nền, -2 Tinh thần',
        effect: { baseBurnDelta: -2_000, moraleDelta: -2 },
      },
      {
        id: 'upgrade_model_quality',
        label: 'Nâng cấp lên mô hình cao cấp hơn để tăng chất lượng',
        description: 'Chấp nhận chi phí API cao hơn để cải thiện trải nghiệm AI cho khách hàng.',
        impactHint: '+5 Chất lượng SP, +$12K Chi phí quý',
        effect: { productDelta: 5, burnDelta: 12_000 },
      },
      {
        id: 'launch_freemium_ai_tier',
        label: 'Mở rộng hạn mức dùng thử miễn phí để hút user mới',
        description: 'Tận dụng giá API rẻ để kéo người dùng mới nhưng tăng tải hạ tầng và giảm ARPU.',
        impactHint: '+7% Người dùng, +$14K Chi phí quý, -4% ARPU',
        effect: { usersMultiplier: 1.07, burnDelta: 14_000, arpuMultiplier: 0.96 },
      },
    ],
  },
  {
    id: 'saas_enterprise_sso_demand',
    title: 'Khách hàng Enterprise yêu cầu SSO & On-Premise',
    category: 'Khách hàng',
    industryFilter: ['saas_ai'],
    description:
      'Ba tập đoàn lớn chỉ ký hợp đồng năm nếu sản phẩm hỗ trợ đăng nhập SSO và triển khai riêng.',
    choices: [
      {
        id: 'build_enterprise_suite',
        label: 'Xây gói Enterprise Security chuyên biệt',
        description: 'Đội kỹ thuật làm việc cường độ cao nhưng mở khóa ARPU cao hơn.',
        impactHint: '+$18K Chi phí quý, +5% ARPU, +3 Chất lượng SP, -6 Tinh thần',
        effect: {
          burnDelta: 18_000,
          arpuMultiplier: 1.05,
          productDelta: 3,
          moraleDelta: -6,
        },
      },
      {
        id: 'focus_self_serve',
        label: 'Từ chối On-Premise, dồn lực bản Cloud tự phục vụ',
        description: 'Giữ sản phẩm tinh gọn và thu hút thêm khách hàng SMB nhưng mất doanh thu hợp đồng lớn.',
        impactHint: '+3% Người dùng, -4% Doanh thu quý, +1 Tinh thần',
        effect: { usersMultiplier: 1.03, revenueMultiplier: 0.96, moraleDelta: 1 },
      },
      {
        id: 'hybrid_vpc_connector',
        label: 'Ra mắt bộ kết nối VPC trung gian trong 1 quý',
        description: 'Đáp ứng phần lớn yêu cầu bảo mật với chi phí kỹ thuật đáng kể.',
        impactHint: '+$16K Chi phí quý, +3% ARPU, +1% Người dùng',
        effect: { burnDelta: 16_000, arpuMultiplier: 1.03, usersMultiplier: 1.01 },
      },
    ],
  },
  {
    id: 'saas_open_source_rival',
    title: 'Đối thủ mã nguồn mở gây sốt trên GitHub',
    category: 'Đối thủ',
    industryFilter: ['saas_ai'],
    description:
      'Một dự án mã nguồn mở có tính năng tương đồng vừa đạt 20K stars và thu hút cộng đồng dev.',
    choices: [
      {
        id: 'open_core_plugin',
        label: 'Mở nguồn một phần SDK & bán gói Cloud quản trị',
        description: 'Biến cộng đồng thành phễu người dùng mới nhưng giảm nhẹ ARPU trung bình.',
        impactHint: '-18% Doanh thu quý, +4 Chất lượng SP, -2 Tinh thần',
        effect: { revenueMultiplier: 0.82, productDelta: 4, moraleDelta: -2 },
      },
      {
        id: 'double_down_managed_sla',
        label: 'Nhấn mạnh cam kết SLA & hỗ trợ 24/7',
        description: 'Giữ vững định vị doanh nghiệp, chấp nhận mất nhóm khách cá nhân nhạy giá.',
        impactHint: '-14% Người dùng, -4 Tinh thần',
        effect: { usersMultiplier: 0.86, moraleDelta: -4 },
      },
      {
        id: 'acquire_contributor_plugins',
        label: 'Tài trợ các tác giả plugin cộng đồng để hút về hệ sinh thái',
        description: 'Biến cộng đồng đối thủ thành đối tác phân phối với chi phí marketing và chia sẻ doanh thu.',
        impactHint: '+$20K Chi phí quý, -8% Doanh thu quý, -4 Tinh thần, -8% Doanh thu đối thủ đầu',
        effect: {
          burnDelta: 20_000,
          revenueMultiplier: 0.92,
          moraleDelta: -4,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.92,
            reactionLabel: 'Bị lôi kéo hệ sinh thái cộng đồng',
          },
        },
      },
    ],
  },
  {
    id: 'saas_gpu_shortage',
    title: 'Khan hiếm cụm GPU huấn luyện mô hình',
    category: 'Nội bộ',
    industryFilter: ['saas_ai'],
    description:
      'Nhu cầu AI tăng vọt khiến chi phí thuê cụm GPU cho tác vụ huấn luyện và inference đội giá.',
    choices: [
      {
        id: 'reserve_gpu_cluster',
        label: 'Đặt cọc thuê cụm GPU dài hạn',
        description: 'Tốn tiền mặt trả trước và tăng chi phí nền để đảm bảo tốc độ sản phẩm.',
        impactHint: '+$12K Chi phí quý, +$6K Burn nền, +4 Chất lượng SP, -3 Tinh thần',
        effect: {
          burnDelta: 12_000,
          baseBurnDelta: 6_000,
          productDelta: 4,
          moraleDelta: -3,
        },
      },
      {
        id: 'quantize_models',
        label: 'Nén mô hình để chạy tiết kiệm tài nguyên',
        description: 'Không tốn thêm ngân sách nhưng độ chính xác AI và trải nghiệm giảm nhẹ.',
        impactHint: '-5 Chất lượng SP, -6% Người dùng',
        effect: { productDelta: -5, usersMultiplier: 0.94 },
      },
      {
        id: 'multi_cloud_spot_routing',
        label: 'Điều phối tải sang các cụm Spot GPU đa vùng',
        description: 'Tránh đầu tư dài hạn nhưng độ ổn định giảm nhẹ và đội ngũ kỹ thuật phải trực vận hành liên tục.',
        impactHint: '+$14K Chi phí quý, -7 Tinh thần, -1 Chất lượng SP',
        effect: { burnDelta: 14_000, moraleDelta: -7, productDelta: -1 },
      },
    ],
  },

  // Commerce (4)
  {
    id: 'commerce_mega_sale_campaign',
    title: 'Siêu hội mua sắm 11.11 / Black Friday',
    category: 'Thị trường',
    industryFilter: ['commerce'],
    description:
      'Lượng truy cập mua sắm tăng gấp ba lần trong tuần lễ siêu khuyến mãi lớn nhất năm.',
    choices: [
      {
        id: 'flash_sale_subsidy',
        label: 'Tung voucher giảm sâu để bùng nổ đơn hàng',
        description: 'Đẩy mạnh lượng người mua mới và tổng doanh thu nhưng tốn ngân sách trợ giá.',
        impactHint: '+15% Người dùng, +$16K Chi phí quý, -8% Doanh thu quý',
        effect: {
          usersMultiplier: 1.15,
          burnDelta: 16_000,
          revenueMultiplier: 0.92,
        },
      },
      {
        id: 'bundle_margin_focus',
        label: 'Bán combo giữ biên lợi nhuận thay vì giảm giá sốc',
        description: 'Tăng nhẹ giá trị đơn trung bình và giữ đội vận hành ổn định.',
        impactHint: '+2% ARPU, +2 Tinh thần',
        effect: { arpuMultiplier: 1.02, moraleDelta: 2 },
      },
      {
        id: 'vip_early_access_club',
        label: 'Mở bán sớm độc quyền cho thành viên VIP trả trước',
        description: 'Thu tiền mặt vừa phải và giữ chân nhóm khách chi tiêu cao nhưng giảm tốc độ khách mới và tăng tải vận hành.',
        impactHint: '+$6K Tiền mặt, +2% ARPU, -6% Người dùng mới, -2 Tinh thần',
        effect: { cashDelta: 6_000, arpuMultiplier: 1.02, usersMultiplier: 0.94, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'commerce_logistics_bottleneck',
    title: 'Tắc nghẽn kho vận & giao hàng chặng cuối',
    category: 'Đối thủ',
    industryFilter: ['commerce'],
    description:
      'Đơn vị giao nhận quá tải mùa cao điểm khiến thời gian giao hàng kéo dài gấp đôi.',
    choices: [
      {
        id: 'express_3pl_switch',
        label: 'Thuê thêm đội giao hàng hỏa tốc dự phòng',
        description: 'Chi phí quý tăng nhưng giữ trải nghiệm giao nhanh và giữ chân khách.',
        impactHint: '+$8K Chi phí quý, -14% Doanh thu quý, -3 Tinh thần',
        effect: { burnDelta: 8_000, revenueMultiplier: 0.86, moraleDelta: -3 },
      },
      {
        id: 'delay_compensation_vouchers',
        label: 'Chấp nhận giao chậm & tặng mã giảm giá lần sau',
        description: 'Không tốn chi phí thuê ngoài nhưng mất một phần khách hàng thiếu kiên nhẫn.',
        impactHint: '-12% Người dùng, -6 Tinh thần',
        effect: { usersMultiplier: 0.88, moraleDelta: -6 },
      },
      {
        id: 'regional_pickup_lockers',
        label: 'Mở điểm nhận hàng liên kết để giảm tải giao tận nhà',
        description: 'Cải thiện quy trình giao nhận dài hạn nhưng tốn chi phí thiết lập ban đầu.',
        impactHint: '+$14K Chi phí quý, +3 Chất lượng SP, -4% Doanh thu quý',
        effect: { burnDelta: 14_000, productDelta: 3, revenueMultiplier: 0.96 },
      },
    ],
  },
  {
    id: 'commerce_livestream_kol_boom',
    title: 'Cơn sốt Livestream & KOL chốt đơn',
    category: 'Thị trường',
    industryFilter: ['commerce'],
    description:
      'Một nhóm KOL top đầu đề nghị hợp tác phiên livestream độc quyền giới thiệu sản phẩm của bạn.',
    choices: [
      {
        id: 'sponsor_mega_live',
        label: 'Chốt gói tài trợ Mega-Live chia hoa hồng',
        description: 'Chi phí booking cao nhưng kéo lượng lớn khách hàng mới ngay trong quý.',
        impactHint: '+$24K Chi phí quý, +15% Người dùng',
        effect: { burnDelta: 24_000, usersMultiplier: 1.15 },
      },
      {
        id: 'inhouse_live_team',
        label: 'Tự xây đội livestream nội bộ dài hạn',
        description: 'Tăng trưởng chậm hơn nhưng tối ưu biên lợi nhuận và tinh thần tự chủ.',
        impactHint: '+8% Người dùng, +$14K Chi phí quý',
        effect: { usersMultiplier: 1.08, burnDelta: 14_000 },
      },
      {
        id: 'affiliate_micro_kol_network',
        label: 'Chia hoa hồng qua mạng lưới hàng trăm Micro-KOL',
        description: 'Không tốn phí booking cố định, chia sẻ một phần doanh thu theo đơn thành công.',
        impactHint: '+10% Người dùng, -8% Doanh thu quý, +2 Tinh thần',
        effect: { usersMultiplier: 1.1, revenueMultiplier: 0.92, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'commerce_return_rate_spike',
    title: 'Tỷ lệ hoàn hàng COD tăng vọt',
    category: 'Khách hàng',
    industryFilter: ['commerce'],
    description:
      'Tỷ lệ bom hàng và đổi trả tăng lên 18% làm bào mòn biên lợi nhuận gộp.',
    choices: [
      {
        id: 'require_prepaid_deposit',
        label: 'Áp dụng xác nhận cọc trước với đơn giá trị cao',
        description: 'Cải thiện chất lượng doanh thu nhưng làm giảm tốc độ chốt đơn mới.',
        impactHint: '-15% Doanh thu quý, -3 Tinh thần',
        effect: { revenueMultiplier: 0.85, moraleDelta: -3 },
      },
      {
        id: 'upgrade_packaging_qa',
        label: 'Đầu tư kiểm định đóng gói & đổi trả miễn phí',
        description: 'Tốn thêm chi phí vận hành để hạn chế tỷ lệ hoàn đơn.',
        impactHint: '+$10K Chi phí quý, -8% Doanh thu quý, +5 Chất lượng SP',
        effect: { burnDelta: 10_000, revenueMultiplier: 0.92, productDelta: 5 },
      },
      {
        id: 'ai_risk_scoring_cod',
        label: 'Tích hợp chấm điểm rủi ro đơn COD theo lịch sử',
        description: 'Lọc các đơn ảo ngay từ khâu đặt hàng nhưng tốn chi phí tích hợp và giảm nhẹ doanh thu.',
        impactHint: '+$9K Chi phí quý, -4% Doanh thu quý, -3% Người dùng',
        effect: { burnDelta: 9_000, revenueMultiplier: 0.96, usersMultiplier: 0.97 },
      },
    ],
  },

  // EdTech / Health (4)
  {
    id: 'edhealth_accreditation_review',
    title: 'Thẩm định chứng nhận chuyên môn Y tế / Giáo dục',
    category: 'Khách hàng',
    industryFilter: ['edtech_health'],
    description:
      'Hội đồng chuyên môn mở đợt đánh giá chất lượng nội dung và quy trình an toàn người dùng.',
    choices: [
      {
        id: 'board_certification',
        label: 'Mời hội đồng cố vấn chuyên môn thẩm định toàn diện',
        description: 'Nâng uy tín thương hiệu rõ rệt và tăng bội số định giá.',
        impactHint: '+$14K Chi phí quý, +6 Chất lượng SP, +0.15x Định giá',
        effect: {
          burnDelta: 14_000,
          productDelta: 6,
          valuationMultiplierDelta: 0.15,
        },
      },
      {
        id: 'self_attestation',
        label: 'Tự rà soát nội bộ để tiết kiệm ngân sách',
        description: 'Giữ chi phí thấp nhưng tốc độ tăng trưởng và tinh thần giảm nhẹ.',
        impactHint: '-6% Người dùng, -3 Tinh thần',
        effect: { usersMultiplier: 0.94, moraleDelta: -3 },
      },
      {
        id: 'peer_hospital_university_pilot',
        label: 'Mời 3 trường học / phòng khám đầu ngành đồng thẩm định',
        description: 'Chi phí kiểm toán vừa phải, tăng tốc lan tỏa nhưng giảm nhẹ doanh thu thí điểm.',
        impactHint: '+$10K Chi phí quý, -10% Doanh thu quý, +5% Người dùng, +2 Chất lượng SP',
        effect: {
          burnDelta: 10_000,
          revenueMultiplier: 0.9,
          usersMultiplier: 1.05,
          productDelta: 2,
        },
      },
    ],
  },
  {
    id: 'edhealth_b2b_school_hospital',
    title: 'Hợp đồng triển khai chuỗi Trường học / Phòng khám',
    category: 'Khách hàng',
    industryFilter: ['edtech_health'],
    description:
      'Một hệ thống 40 cơ sở giáo dục & y tế muốn mua gói triển khai đồng bộ trong 12 tháng.',
    choices: [
      {
        id: 'deploy_dedicated_onboarding',
        label: 'Cử đội ngũ triển khai trực tiếp tại cơ sở',
        description: 'Thu tiền mặt trả trước lớn và tăng mạnh tệp người dùng tổ chức.',
        impactHint: '+$10K Chi phí quý, +10% Người dùng, -8 Tinh thần',
        effect: { burnDelta: 10_000, usersMultiplier: 1.1, moraleDelta: -8 },
      },
      {
        id: 'remote_train_champions',
        label: 'Đào tạo trực tuyến cho đầu mối quản lý',
        description: 'Tiết kiệm nhân lực, tăng nhẹ ARPU gói tổ chức.',
        impactHint: '-8% Doanh thu quý, +6% ARPU, -2 Tinh thần',
        effect: {
          revenueMultiplier: 0.92,
          arpuMultiplier: 1.06,
          moraleDelta: -2,
        },
      },
      {
        id: 'pilot_10_flagship_sites',
        label: 'Triển khai thí điểm 10 cơ sở trọng điểm trước',
        description: 'Chi phí triển khai vừa phải, giữ nhịp độ sản phẩm ổn định để mở rộng sau.',
        impactHint: '+$12K Chi phí quý, +4% Người dùng, +2 Chất lượng SP, -3 Tinh thần',
        effect: {
          burnDelta: 12_000,
          usersMultiplier: 1.04,
          productDelta: 2,
          moraleDelta: -3,
        },
      },
    ],
  },
  {
    id: 'edhealth_privacy_audit',
    title: 'Kiểm định bảo mật hồ sơ học viên / bệnh nhân',
    category: 'Nội bộ',
    industryFilter: ['edtech_health'],
    description:
      'Quy định mới yêu cầu mã hóa đầu cuối toàn bộ hồ sơ sức khỏe và dữ liệu học tập cá nhân.',
    choices: [
      {
        id: 'zero_trust_encryption',
        label: 'Nâng cấp kiến trúc mã hóa đạt chuẩn quốc tế',
        description: 'Chi phí hạ tầng tăng nhẹ nhưng bảo vệ vững chắc niềm tin khách hàng.',
        impactHint: '+$14K Chi phí quý, +$4K Burn nền, +6 Chất lượng SP',
        effect: { burnDelta: 14_000, baseBurnDelta: 4_000, productDelta: 6 },
      },
      {
        id: 'minimal_compliance_patch',
        label: 'Chỉ vá các điểm lưu trữ bắt buộc tối thiểu',
        description: 'Giữ chi phí quý thấp nhưng làm chậm cải tiến tính năng và giảm niềm tin.',
        impactHint: '-10% Người dùng, -4 Chất lượng SP, -4 Tinh thần',
        effect: { usersMultiplier: 0.9, productDelta: -4, moraleDelta: -4 },
      },
      {
        id: 'managed_hipaa_vault_saas',
        label: 'Thuê kho lưu trữ mã hóa bên thứ ba để ra mắt nhanh',
        description: 'Tránh quá tải kỹ thuật nội bộ nhưng tăng chi phí hạ tầng và định kỳ.',
        impactHint: '+$8K Chi phí quý, +$7K Burn nền, +3 Chất lượng SP',
        effect: { burnDelta: 8_000, baseBurnDelta: 7_000, productDelta: 3 },
      },
    ],
  },
  {
    id: 'edhealth_seasonal_enrollment',
    title: 'Mùa cao điểm tuyển sinh / khám định kỳ',
    category: 'Thị trường',
    industryFilter: ['edtech_health'],
    description:
      'Nhu cầu đăng ký gói học tập và chăm sóc sức khỏe tăng mạnh đầu mùa tựu trường & kiểm tra định kỳ.',
    choices: [
      {
        id: 'annual_plan_push',
        label: 'Đẩy mạnh gói năm trả trước ưu đãi',
        description: 'Bơm dòng tiền mặt tức thì và giữ chân người dùng dài hạn.',
        impactHint: '+$10K Tiền mặt, +8% Người dùng, +$16K Chi phí quý',
        effect: { cashDelta: 10_000, usersMultiplier: 1.08, burnDelta: 16_000 },
      },
      {
        id: 'premium_coaching_tier',
        label: 'Mở gói kèm chuyên gia 1-1 giá trị cao',
        description: 'Tăng doanh thu trên mỗi người dùng nhưng đội vận hành chịu thêm áp lực.',
        impactHint: '+4% ARPU, +$8K Chi phí quý, -3 Tinh thần',
        effect: { arpuMultiplier: 1.04, burnDelta: 8_000, moraleDelta: -3 },
      },
      {
        id: 'referral_study_group_bundle',
        label: 'Tặng gói nhóm bạn bè / gia đình để tăng lan tỏa tự nhiên',
        description: 'Chấp nhận giảm ARPU và tăng chi phí hỗ trợ để mở rộng người dùng mới.',
        impactHint: '+8% Người dùng, -6% ARPU, +$10K Chi phí quý',
        effect: { usersMultiplier: 1.08, arpuMultiplier: 0.94, burnDelta: 10_000 },
      },
    ],
  },
];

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
      {
        id: 'annual_lockin_bonus',
        label: 'Tặng thêm 2 tháng sử dụng nếu đóng trước cả năm',
        description: 'Thu dòng tiền mặt ổn định nhưng giảm giá trị trung bình và tăng tải chăm sóc.',
        impactHint: '+$10K Tiền mặt, -6% ARPU, -3 Tinh thần',
        effect: { cashDelta: 10_000, arpuMultiplier: 0.94, moraleDelta: -3 },
      },
      {
        id: 'downsell_lite_tier',
        label: 'Mở gói rút gọn (Lite) cho khách hàng cắt giảm ngân sách',
        description: 'Giữ chân khách hàng nhưng đội hỗ trợ phải chăm thêm nhiều tài khoản nhỏ.',
        impactHint: '+6% Người dùng, -6% ARPU, -3 Tinh thần',
        effect: { usersMultiplier: 1.06, arpuMultiplier: 0.94, moraleDelta: -3 },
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
      {
        id: 'counter_benchmark_campaign',
        label: 'Công bố bài kiểm thử so sánh hiệu năng thực tế với đối thủ',
        description: 'Chi ngân sách truyền thông để kìm hãm đà tăng trưởng của đối thủ dẫn đầu.',
        impactHint: '+$16K Chi phí quý, +4% Người dùng, -3 Tinh thần, -10% Doanh thu đối thủ đầu',
        effect: {
          burnDelta: 16_000,
          usersMultiplier: 1.04,
          moraleDelta: -3,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.9,
            reactionLabel: 'Bị phản công truyền thông so sánh trực diện',
          },
        },
      },
      {
        id: 'partner_ai_plugin_fast',
        label: 'Tích hợp nhanh API bên thứ 3 để có tính năng tương tự',
        description: 'Rút ngắn thời gian ra mắt nhưng tăng chi phí nền hàng quý và áp lực kỹ thuật.',
        impactHint: '+$6K Burn nền, +3 Chất lượng SP, -2 Tinh thần',
        effect: { baseBurnDelta: 6_000, productDelta: 3, moraleDelta: -2 },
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
      {
        id: 'co_funded_pilot_phase',
        label: 'Đề nghị gói thí điểm 90 ngày có trả phí trước khi tùy chỉnh',
        description: 'Giảm rủi ro cho đội kỹ thuật nhưng tốn chi phí triển khai ban đầu.',
        impactHint: '+$10K Chi phí quý, +4% ARPU, +2 Chất lượng SP, -3 Tinh thần',
        effect: {
          burnDelta: 10_000,
          arpuMultiplier: 1.04,
          productDelta: 2,
          moraleDelta: -3,
        },
      },
      {
        id: 'hire_security_contractor',
        label: 'Thuê chuyên gia bảo mật ngoài làm phần tùy chỉnh riêng',
        description: 'Bảo toàn sức đội ngũ nội bộ và giữ tiến độ sản phẩm nhưng tốn tiền thuê ngoài.',
        impactHint: '+$26K Chi phí quý, +7% ARPU, +3 Tinh thần',
        effect: { burnDelta: 26_000, arpuMultiplier: 1.07, moraleDelta: 3 },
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
      {
        id: 'pass_through_infra_fee',
        label: 'Phụ thu nhẹ hạ tầng cho các gói dùng tài nguyên cao',
        description: 'Bù đắp một phần hóa đơn cloud bằng doanh thu trên mỗi khách nhưng giảm nhẹ người dùng.',
        impactHint: '+5% ARPU, -5% Người dùng, -2 Tinh thần',
        effect: { arpuMultiplier: 1.05, usersMultiplier: 0.95, moraleDelta: -2 },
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
      {
        id: 'convert_to_paid_priority',
        label: 'Mở luồng đăng ký ưu tiên có thu phí cho khách doanh nghiệp',
        description: 'Tăng người dùng trả phí và ARPU nhưng tốn chi phí vận hành hỗ trợ.',
        impactHint: '+$10K Chi phí quý, +8% Người dùng, +4% ARPU, -3 Tinh thần',
        effect: {
          burnDelta: 10_000,
          usersMultiplier: 1.08,
          arpuMultiplier: 1.04,
          moraleDelta: -3,
        },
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
      {
        id: 'esop_vesting_retention',
        label: 'Thưởng thêm 1.5% ESOP gắn bó dài hạn thay vì tăng lương cứng',
        description: 'Giữ người không tăng burn nền hàng tháng, đổi lại pha loãng nhẹ cổ phần.',
        impactHint: '-1.5% Cổ phần, +4 Tinh thần, +2 Chất lượng SP',
        effect: { equityDelta: -1.5, moraleDelta: 4, productDelta: 2 },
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
      {
        id: 'inhouse_soc2_sprint',
        label: 'Tự chuẩn hóa bảo mật nội bộ trước khi thuê đánh giá rút gọn',
        description: 'Giảm một nửa chi phí kiểm toán nhưng đội kỹ thuật phải tăng ca xử lý tài liệu.',
        impactHint: '+$10K Chi phí quý, +5 Chất lượng SP, +4% ARPU, -8 Tinh thần',
        effect: {
          burnDelta: 10_000,
          productDelta: 5,
          arpuMultiplier: 1.04,
          moraleDelta: -8,
        },
      },
      {
        id: 'soc2_renewal_discount',
        label: 'Giảm giá gia hạn 10% kèm cam kết hoàn tất SOC2 vào quý tới',
        description: 'Giữ chân khách hàng hiện tại nhưng doanh thu quý giảm và đội ngũ chịu áp lực tiến độ.',
        impactHint: '-10% Doanh thu quý, -1 Tinh thần',
        effect: { revenueMultiplier: 0.9, moraleDelta: -1 },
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
      {
        id: 'co_marketing_no_code_zap',
        label: 'Kết nối qua Webhook nhẹ & đồng tổ chức webinar với đối tác',
        description: 'Chi phí tích hợp thấp, thu thêm người dùng vừa phải và giữ tiến độ sản phẩm.',
        impactHint: '+$4K Chi phí quý, +9% Người dùng, +2 Tinh thần',
        effect: { burnDelta: 4_000, usersMultiplier: 1.09, moraleDelta: 2 },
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
      {
        id: 'hotfix_redundant_cluster',
        label: 'Đầu tư cụm dự phòng tự động chuyển mạch (Failover) ngay',
        description: 'Tốn chi phí hạ tầng quý và sức đội ngũ nhưng nâng độ ổn định sản phẩm.',
        impactHint: '+$16K Chi phí quý, +5 Chất lượng SP, -2 Tinh thần',
        effect: { burnDelta: 16_000, productDelta: 5, moraleDelta: -2 },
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
      {
        id: 'launch_ai_onboarding_concierge',
        label: 'Dùng AI hỗ trợ khách mới để tăng tỷ lệ kích hoạt',
        description: 'Thu hút thêm người dùng trả phí và tăng ARPU với chi phí vận hành AI.',
        impactHint: '+$8K Chi phí quý, +6% Người dùng, +3% ARPU',
        effect: { burnDelta: 8_000, usersMultiplier: 1.06, arpuMultiplier: 1.03 },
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
      {
        id: 'venture_debt_tranche',
        label: 'Đàm phán gói vay chuyển đổi không pha loãng ngay',
        description: 'Nhận vốn vừa phải không mất cổ phần ngay, đổi lại tăng burn nền hàng quý.',
        impactHint: '+$75K Tiền mặt, +$6K Burn nền, +0.1x Định giá',
        effect: {
          cashDelta: 75_000,
          baseBurnDelta: 6_000,
          valuationMultiplierDelta: 0.1,
        },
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
      {
        id: 'compliance_as_sales_moat',
        label: 'Dùng chuẩn tuân thủ mới làm lợi thế đấu thầu trước đối thủ',
        description: 'Chi thêm ngân sách pháp lý & truyền thông để lấy thị phần từ đối thủ chậm chân.',
        impactHint: '+$24K Chi phí quý, +5% ARPU, -10% Doanh thu đối thủ đầu',
        effect: {
          burnDelta: 24_000,
          arpuMultiplier: 1.05,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.9,
            reactionLabel: 'Mất hợp đồng do chậm chuẩn tuân thủ',
          },
        },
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
      {
        id: 'dual_vendor_failover',
        label: 'Tích hợp thêm đối tác dự phòng song song để tự động chuyển luồng',
        description: 'Đội kỹ thuật vất vả hơn nhưng giảm rủi ro phụ thuộc và tăng nhẹ chất lượng.',
        impactHint: '+$8K Chi phí quý, +4 Chất lượng SP, -4 Tinh thần',
        effect: { burnDelta: 8_000, productDelta: 4, moraleDelta: -4 },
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
      {
        id: 'commercial_distribution_mou',
        label: 'Đề nghị ký thỏa thuận phân phối thương mại thay vì bán cổ phần',
        description: 'Không pha loãng cổ phần, chia doanh thu quý và chi ngân sách đồng tiếp thị để mở rộng khách mới.',
        impactHint: '-12% Doanh thu quý, +6% Người dùng, +$10K Chi phí quý',
        effect: {
          revenueMultiplier: 0.88,
          usersMultiplier: 1.06,
          burnDelta: 10_000,
        },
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
      {
        id: 'vip_invite_paid_wave',
        label: 'Mở cổng ưu tiên có thu phí cho nhóm khách doanh nghiệp',
        description: 'Kiểm soát tải hạ tầng nhưng tốn chi phí vận hành hỗ trợ và đội ngũ quá tải.',
        impactHint: '+10% Người dùng, +3% ARPU, +$18K Chi phí quý, -4 Tinh thần',
        effect: { usersMultiplier: 1.1, arpuMultiplier: 1.03, burnDelta: 18_000, moraleDelta: -4 },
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
      {
        id: 'freeze_non_essential_cap',
        label: 'Đóng băng tuyển mới & cắt chi tiêu marketing thử nghiệm',
        description: 'Hạ đốt tiền nền vừa phải mà không cần thuê kiểm toán ngoài đắt đỏ.',
        impactHint: '-$7K Burn nền, -4% Người dùng, -2 Tinh thần',
        effect: { baseBurnDelta: -7_000, usersMultiplier: 0.96, moraleDelta: -2 },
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
  // 7 New Rival-Competition Events (Đối thủ) + 2 Strategic Events
  {
    id: 'rival_price_war_blitz',
    title: 'Đối thủ tung chiến dịch giảm giá 40% giành khách',
    category: 'Đối thủ',
    description:
      'Đối thủ lớn nhất bất ngờ trợ giá mạnh tay cho toàn bộ gói thuê bao mới trong quý nhằm hút sạch tệp khách tăng trưởng.',
    choices: [
      {
        id: 'match_discount_blitz',
        label: 'Đáp trả giảm giá tương ứng để giữ thị phần',
        description: 'Giữ chân và mở rộng người dùng mới nhưng biên doanh thu quý này giảm nhẹ.',
        impactHint: '-10% Doanh thu quý, +6% Người dùng, +$4K Chi phí quý, -10% DT đối thủ đầu',
        effect: {
          revenueMultiplier: 0.9,
          usersMultiplier: 1.06,
          burnDelta: 4_000,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.9,
            reactionLabel: 'Bị đáp trả trực diện trong chiến tranh giá',
          },
        },
      },
      {
        id: 'hold_value_upsell',
        label: 'Giữ giá, tặng thêm tính năng cao cấp cho khách trung thành',
        description: 'Bảo vệ ARPU nhưng tốn chi phí triển khai và mất nhẹ một nhóm khách nhạy giá.',
        impactHint: '+4% ARPU, +2 Chất lượng SP, -5% Người dùng, +$6K Chi phí quý',
        effect: { arpuMultiplier: 1.04, productDelta: 2, usersMultiplier: 0.95, burnDelta: 6_000 },
      },
      {
        id: 'annual_prepay_shield',
        label: 'Khóa hợp đồng năm giá ưu đãi để hút tiền mặt sớm',
        description: 'Thu tiền mặt ngay nhưng giảm biên doanh thu và tăng áp lực chăm sóc khách hàng.',
        impactHint: '+$12K Tiền mặt, -6% ARPU, -4% Doanh thu quý, -3 Tinh thần',
        effect: { cashDelta: 12_000, arpuMultiplier: 0.94, revenueMultiplier: 0.96, moraleDelta: -3 },
      },
      {
        id: 'expose_rival_hidden_fees',
        label: 'Tung chiến dịch minh bạch chi phí ẩn của đối thủ',
        description: 'Tốn ngân sách marketing quý để thu hút khách mới và kìm đà tăng trưởng của đối thủ.',
        impactHint: '+$12K Chi phí quý, +3% Người dùng, -8% DT đối thủ đầu, -3 Tinh thần',
        effect: {
          burnDelta: 12_000,
          usersMultiplier: 1.03,
          moraleDelta: -3,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.92,
            reactionLabel: 'Bị phanh phui điều khoản ẩn khi trợ giá',
          },
        },
      },
    ],
  },
  {
    id: 'rival_talent_poach_raid',
    title: 'Đối thủ rải lời mời săn kỹ sư & sales hàng loạt',
    category: 'Đối thủ',
    description:
      'Một đối thủ vừa gọi vốn lớn đang tiếp cận trực tiếp các nhân sự nòng cốt của bạn với mức thưởng ký hợp đồng cao.',
    choices: [
      {
        id: 'broad_retention_bonus',
        label: 'Chi gói thưởng giữ chân & gắn kết toàn đội ngũ',
        description: 'Tốn tiền mặt vừa phải để nâng tinh thần và giữ nhịp độ sản phẩm.',
        impactHint: '-$16K Tiền mặt, +6 Tinh thần, +2 Chất lượng SP',
        effect: { cashDelta: -16_000, moraleDelta: 6, productDelta: 2 },
      },
      {
        id: 'esop_refresh_grant',
        label: 'Cấp thêm quyền chọn cổ phần (ESOP) cho nhóm chủ chốt',
        description: 'Giữ người không mất tiền mặt ngay nhưng pha loãng cổ phần và tăng nhẹ burn nền.',
        impactHint: '-1.5% Cổ phần, +$2K Burn nền, +4 Tinh thần, -4% DT đối thủ đầu',
        effect: {
          equityDelta: -1.5,
          baseBurnDelta: 2_000,
          moraleDelta: 4,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.96,
            reactionLabel: 'Thất bại trong đợt săn nhân sự',
          },
        },
      },
      {
        id: 'hire_lean_replace_bench',
        label: 'Không chạy đua lương, chấp nhận xoay tua nhân sự mới',
        description: 'Giữ chặt kỷ luật chi phí nhưng tinh thần và chất lượng tạm thời giảm nhẹ.',
        impactHint: '-5 Tinh thần, -3 Chất lượng SP, -$3K Burn nền',
        effect: { moraleDelta: -5, productDelta: -3, baseBurnDelta: -3_000 },
      },
    ],
  },
  {
    id: 'rival_launch_clash',
    title: 'Trùng lịch ra mắt phiên bản lớn với đối thủ',
    category: 'Đối thủ',
    description:
      'Cả bạn và đối thủ dẫn đầu đều lên kế hoạch công bố bản nâng cấp chiến lược trong cùng tuần lễ công nghệ.',
    choices: [
      {
        id: 'blitz_launch_event',
        label: 'Đẩy mạnh ngân sách sự kiện ra mắt để chiếm sóng truyền thông',
        description: 'Tốn chi phí marketing quý nhưng kéo người dùng mới và kìm đối thủ.',
        impactHint: '+$18K Chi phí quý, +10% Người dùng, -2 Tinh thần, -8% DT đối thủ đầu',
        effect: {
          burnDelta: 18_000,
          usersMultiplier: 1.1,
          moraleDelta: -2,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.92,
            reactionLabel: 'Bị lấn át truyền thông trong tuần ra mắt',
          },
        },
      },
      {
        id: 'delay_two_weeks_polish',
        label: 'Lùi lịch 2 tuần để hoàn thiện độ mượt & bảo mật',
        description: 'Tránh đối đầu trực diện và nâng chất lượng sản phẩm nhưng mất nhẹ khách ngắn hạn.',
        impactHint: '+5 Chất lượng SP, +2 Tinh thần, -4% Người dùng',
        effect: { productDelta: 5, moraleDelta: 2, usersMultiplier: 0.96 },
      },
      {
        id: 'live_migration_promo',
        label: 'Tung công cụ chuyển dữ liệu 1-click hút khách từ đối thủ',
        description: 'Tăng chi phí kỹ thuật và giảm nhẹ doanh thu quý để kéo khách đối thủ sang.',
        impactHint: '+$12K Chi phí quý, +6% Người dùng, -7% Doanh thu quý, -2 Tinh thần, -8% DT đối thủ đầu',
        effect: {
          burnDelta: 12_000,
          usersMultiplier: 1.06,
          revenueMultiplier: 0.93,
          moraleDelta: -2,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.92,
            reactionLabel: 'Bị hút khách qua công cụ chuyển đổi dữ liệu',
          },
        },
      },
      {
        id: 'vip_customer_webinar',
        label: 'Tập trung trình diễn riêng cho nhóm khách hàng doanh nghiệp',
        description: 'Tốn chi phí tổ chức nhẹ và mất ít khách đại chúng để tăng ARPU.',
        impactHint: '+$6K Chi phí quý, +4% ARPU, -3% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 6_000, arpuMultiplier: 1.04, usersMultiplier: 0.97, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'rival_key_account_battle',
    title: 'Đụng độ trực diện giành chuỗi khách hàng trọng điểm',
    category: 'Đối thủ',
    description:
      'Một khách hàng mỏ neo mang lại lưu lượng lớn đang cân nhắc chuyển toàn bộ hợp đồng sang đối thủ cạnh tranh.',
    choices: [
      {
        id: 'custom_sla_concession',
        label: 'Cam kết SLA riêng & ưu đãi giá giữ hợp đồng dài hạn',
        description: 'Chịu giảm nhẹ doanh thu quý và tăng nhẹ burn nền để giữ hợp đồng và chặn đối thủ.',
        impactHint: '-8% Doanh thu quý, +$2K Burn nền, +4% ARPU, -8% DT đối thủ đầu',
        effect: {
          revenueMultiplier: 0.92,
          baseBurnDelta: 2_000,
          arpuMultiplier: 1.04,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.92,
            reactionLabel: 'Vuột mất hợp đồng khách hàng trọng điểm',
          },
        },
      },
      {
        id: 'deploy_dedicated_cs_team',
        label: 'Cử đội hỗ trợ chuyên trách xử lý toàn bộ yêu cầu kỹ thuật',
        description: 'Tốn chi phí vận hành quý và sức đội ngũ nhưng nâng chất lượng sản phẩm.',
        impactHint: '+$12K Chi phí quý, +4 Chất lượng SP, -4 Tinh thần',
        effect: { burnDelta: 12_000, productDelta: 4, moraleDelta: -4 },
      },
      {
        id: 'let_account_go_midmarket',
        label: 'Không nhượng bộ, chuyển hướng đánh tệp khách hàng vừa (Mid-market)',
        description: 'Đối thủ thắng hợp đồng lớn và doanh thu quý giảm nhẹ trong khi bạn mở rộng tập khách vừa.',
        impactHint: '-5% Doanh thu quý, +5% Người dùng, +1 Tinh thần, +10% DT đối thủ đầu',
        effect: {
          revenueMultiplier: 0.95,
          usersMultiplier: 1.05,
          moraleDelta: 1,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 1.1,
            reactionLabel: 'Giành được hợp đồng khách hàng lớn',
          },
        },
      },
    ],
  },
  {
    id: 'rival_pr_smear_campaign',
    title: 'Tin đồn thất thiệt & bài viết bôi nhọ từ đối thủ',
    category: 'Đối thủ',
    description:
      'Nhiều bài đăng ẩn danh lan truyền nghi vấn về độ ổn định hệ thống của bạn đúng lúc khách hàng đang đánh giá.',
    choices: [
      {
        id: 'third_party_audit_report',
        label: 'Công bố báo cáo kiểm định độc lập & đối chất công khai',
        description: 'Tốn chi phí kiểm định để xoay chuyển dư luận và làm suy yếu uy tín đối thủ.',
        impactHint: '+$14K Chi phí quý, +3 Chất lượng SP, +0.2x Định giá, -8% DT đối thủ đầu',
        effect: {
          burnDelta: 14_000,
          productDelta: 3,
          valuationMultiplierDelta: 0.2,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.92,
            reactionLabel: 'Phản tác dụng từ chiến dịch truyền thông bẩn',
          },
        },
      },
      {
        id: 'customer_case_study_wave',
        label: 'Huy động khách hàng hiện tại chia sẻ trải nghiệm thực tế',
        description: 'Chi ngân sách tri ân khách hàng để cải thiện tinh thần và giữ ARPU.',
        impactHint: '+$6K Chi phí quý, +3 Tinh thần, +3% ARPU',
        effect: { burnDelta: 6_000, moraleDelta: 3, arpuMultiplier: 1.03 },
      },
      {
        id: 'legal_cease_and_desist',
        label: 'Khởi kiện & gửi thông báo pháp lý yêu cầu gỡ bài',
        description: 'Răn đe toàn bộ đối thủ trên thị trường với chi phí pháp lý vừa phải.',
        impactHint: '+$10K Chi phí quý, -3 Tinh thần, -5% DT tất cả đối thủ',
        effect: {
          burnDelta: 10_000,
          moraleDelta: -3,
          rivalEffect: {
            target: 'all',
            revenueMultiplier: 0.95,
            reactionLabel: 'Bị cảnh cáo pháp lý về truyền thông cạnh tranh',
          },
        },
      },
      {
        id: 'stay_silent_ship_product',
        label: 'Im lặng tập trung sửa lỗi và phát hành bản cập nhật mới',
        description: 'Bảo toàn tiền mặt nhưng mất một số khách hàng mới do tin đồn.',
        impactHint: '-8% Người dùng, +4 Chất lượng SP, -2 Tinh thần',
        effect: { usersMultiplier: 0.92, productDelta: 4, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'rival_channel_exclusivity',
    title: 'Đối thủ ký độc quyền với kênh phân phối lớn',
    category: 'Đối thủ',
    description:
      'Một hệ thống phân phối / đại lý chủ lực thông báo sắp khóa hợp đồng độc quyền với đối thủ nếu bạn không hành động.',
    choices: [
      {
        id: 'counter_co_marketing_fund',
        label: 'Cam kết quỹ đồng tiếp thị để giữ quyền phân phối song song',
        description: 'Tốn chi phí quý để giữ kênh bán và chặn thế độc quyền của đối thủ.',
        impactHint: '+$14K Chi phí quý, +7% Người dùng, -8% DT đối thủ đầu',
        effect: {
          burnDelta: 14_000,
          usersMultiplier: 1.07,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.92,
            reactionLabel: 'Không thể khóa độc quyền kênh phân phối',
          },
        },
      },
      {
        id: 'build_direct_inbound_seo',
        label: 'Chuyển ngân sách sang kênh Inbound & bán trực tiếp (Direct)',
        description: 'Đối thủ tăng tốc ngắn hạn, đổi lại tăng ARPU với chi phí đầu tư kênh trực tiếp.',
        impactHint: '+$10K Chi phí quý, +4% ARPU, -2% Người dùng, +8% DT đối thủ đầu',
        effect: {
          burnDelta: 10_000,
          arpuMultiplier: 1.04,
          usersMultiplier: 0.98,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 1.08,
            reactionLabel: 'Độc quyền thành công một kênh phân phối',
          },
        },
      },
      {
        id: 'sign_tier2_reseller_coalition',
        label: 'Liên minh với nhóm đại lý hạng 2 bằng hoa hồng cao hơn',
        description: 'Chia sẻ doanh thu quý để mở rộng độ phủ qua mạng lưới đối tác thay thế.',
        impactHint: '-8% Doanh thu quý, +7% Người dùng, -1 Tinh thần',
        effect: { revenueMultiplier: 0.92, usersMultiplier: 1.07, moraleDelta: -1 },
      },
    ],
  },
  {
    id: 'rival_patent_fud_notice',
    title: 'Đối thủ gửi thư cảnh báo tranh chấp bản quyền',
    category: 'Đối thủ',
    description:
      'Luật sư của đối thủ lớn gửi công văn cáo buộc một mô-đun cốt lõi vi phạm sáng chế, đe dọa khách hàng doanh nghiệp.',
    choices: [
      {
        id: 'retain_ip_litigators',
        label: 'Thuê hãng luật Sở hữu trí tuệ phản tố vô hiệu hóa bằng sáng chế',
        description: 'Tốn tiền mặt vừa phải để bảo vệ định giá và đẩy áp lực ngược lại đối thủ.',
        impactHint: '-$20K Tiền mặt, +0.25x Định giá, -2 Tinh thần, -8% DT đối thủ đầu',
        effect: {
          cashDelta: -20_000,
          valuationMultiplierDelta: 0.25,
          moraleDelta: -2,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.92,
            reactionLabel: 'Bị phản tố vô hiệu hóa hồ sơ sáng chế',
          },
        },
      },
      {
        id: 'cleanroom_rearchitect_module',
        label: 'Viết lại mô-đun theo kiến trúc khác trong nội bộ',
        description: 'Không tốn chi phí kiện tụng nhưng đội kỹ thuật quá tải và chi phí quý tăng.',
        impactHint: '+$10K Chi phí quý, +4 Chất lượng SP, -5 Tinh thần',
        effect: { burnDelta: 10_000, productDelta: 4, moraleDelta: -5 },
      },
      {
        id: 'cross_license_settlement',
        label: 'Đàm phán thỏa thuận cấp phép chéo (Cross-license)',
        description: 'Chấm dứt tranh chấp êm đẹp nhưng phải trả phí bản quyền định kỳ hàng quý.',
        impactHint: '+$4K Burn nền, +2 Tinh thần, -3% Doanh thu quý',
        effect: { baseBurnDelta: 4_000, moraleDelta: 2, revenueMultiplier: 0.97 },
      },
    ],
  },
  {
    id: 'early_design_partner_cohort',
    title: 'Nhóm khách hàng tiên phong đề nghị đồng thiết kế sản phẩm',
    category: 'Khách hàng',
    description:
      'Năm doanh nghiệp vừa muốn tham gia chương trình Design Partner để thử nghiệm sớm và góp ý lộ trình tính năng.',
    choices: [
      {
        id: 'paid_design_partner_cohort',
        label: 'Thu phí ưu đãi & đồng xây dựng tính năng theo nhu cầu thật',
        description: 'Tăng chất lượng sản phẩm và ARPU nhưng tốn chi phí kỹ thuật & sức đội ngũ.',
        impactHint: '+$10K Chi phí quý, +4 Chất lượng SP, +3% ARPU, -5 Tinh thần',
        effect: {
          burnDelta: 10_000,
          productDelta: 4,
          arpuMultiplier: 1.03,
          moraleDelta: -5,
        },
      },
      {
        id: 'free_beta_for_testimonials',
        label: 'Miễn phí 1 quý để đổi lấy bài chứng thực (Case Study)',
        description: 'Giảm doanh thu quý để thu hút thêm một lượng khách hàng mới.',
        impactHint: '-10% Doanh thu quý, +6% Người dùng, +1 Tinh thần',
        effect: { revenueMultiplier: 0.9, usersMultiplier: 1.06, moraleDelta: 1 },
      },
      {
        id: 'pick_two_highest_arpu',
        label: 'Chỉ chọn 2 đối tác lớn nhất để giữ lộ trình sản phẩm tập trung',
        description: 'Tăng giá trị hợp đồng trung bình và chất lượng, bỏ qua nhóm khách nhỏ.',
        impactHint: '+4% ARPU, -6% Người dùng, +2 Chất lượng SP',
        effect: { arpuMultiplier: 1.04, usersMultiplier: 0.94, productDelta: 2 },
      },
    ],
  },
  {
    id: 'late_regional_expansion',
    title: 'Cơ hội mở rộng sang thị trường khu vực Đông Nam Á',
    category: 'Thị trường',
    description:
      'Sản phẩm đã có chỗ đứng trong nước và nhiều đối tác địa phương tại Singapore / Indonesia mời hợp tác mở rộng.',
    choices: [
      {
        id: 'localized_launch_hub',
        label: 'Mở văn phòng đại diện & bản địa hóa sản phẩm toàn diện',
        description: 'Đốt tiền mạnh trong quý và tăng chi phí nền nhưng bứt phá người dùng và định giá.',
        impactHint: '+$38K Chi phí quý, +$8K Burn nền, +20% Người dùng, +0.35x Định giá',
        effect: {
          burnDelta: 38_000,
          baseBurnDelta: 8_000,
          usersMultiplier: 1.2,
          valuationMultiplierDelta: 0.35,
        },
      },
      {
        id: 'remote_english_self_serve',
        label: 'Mở bản tiếng Anh tự phục vụ từ xa trước để thử sức cầu',
        description: 'Chi phí hợp lý hơn, tăng nhẹ người dùng quốc tế và ARPU nhưng đội ngũ thêm tải.',
        impactHint: '+$16K Chi phí quý, +5% Người dùng, +2% ARPU, -2 Tinh thần',
        effect: { burnDelta: 16_000, usersMultiplier: 1.05, arpuMultiplier: 1.02, moraleDelta: -2 },
      },
      {
        id: 'local_distributor_license',
        label: 'Nhượng quyền phân phối qua đối tác bản địa',
        description: 'Nhận khoản phí bản quyền vừa phải, chia sẻ doanh thu và mất thêm công điều phối.',
        impactHint: '+$10K Tiền mặt, -10% Doanh thu quý, -2 Tinh thần',
        effect: { cashDelta: 10_000, revenueMultiplier: 0.9, moraleDelta: -2 },
      },
      {
        id: 'consolidate_home_market',
        label: 'Tạm hoãn mở rộng, dồn lực thống lĩnh thị trường nội địa',
        description: 'Đầu tư thêm vào chất lượng sản phẩm và giữ vững tinh thần đội ngũ.',
        impactHint: '+$8K Chi phí quý, +4 Chất lượng SP, +2 Tinh thần',
        effect: { burnDelta: 8_000, productDelta: 4, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'market_shift_tech_wave',
    title: 'Làn sóng Đổi mới Công nghệ & AI Bùng phát',
    category: 'Thị trường',
    description:
      'Chu kỳ công nghệ mới mở ra làn sóng nâng cấp sản phẩm; thị trường thưởng mạnh cho startup tăng trưởng nhanh.',
    choices: [
      {
        id: 'ride_tech_wave_shift',
        label: 'Bơm ngân sách R&D bắt trọn làn sóng công nghệ',
        description: 'Tăng chi phí quý để đẩy sản phẩm và mở rộng tập người dùng mới.',
        impactHint: '+$12K Chi phí quý, +4 Chất lượng SP, +8% Người dùng · Chuyển pha: Sóng Công nghệ',
        effect: {
          burnDelta: 12_000,
          productDelta: 4,
          usersMultiplier: 1.08,
          marketSentimentOverride: 'tech_wave',
        },
      },
      {
        id: 'monetize_wave_enterprise',
        label: 'Đóng gói tính năng mới bán thêm cho khách doanh nghiệp',
        description: 'Nâng ARPU nhưng đội ngũ chịu thêm áp lực triển khai.',
        impactHint: '+$8K Chi phí quý, +5% ARPU, -2 Tinh thần · Chuyển pha: Sóng Công nghệ',
        effect: {
          burnDelta: 8_000,
          arpuMultiplier: 1.05,
          moraleDelta: -2,
          marketSentimentOverride: 'tech_wave',
        },
      },
      {
        id: 'stay_pragmatic_margin',
        label: 'Giữ kỷ luật chi phí, ưu tiên biên lợi nhuận an toàn',
        description: 'Hạ burn nền và giữ nhịp ổn định khi thị trường bước vào pha thận trọng.',
        impactHint: '-$4K Burn nền, +2 Tinh thần · Chuyển pha: Vĩ mô Thận trọng',
        effect: {
          baseBurnDelta: -4_000,
          moraleDelta: 2,
          marketSentimentOverride: 'macro_caution',
        },
      },
    ],
  },
  {
    id: 'market_shift_capital_boom',
    title: 'Dòng vốn Đầu tư Mạo hiểm Đảo chiều Tích cực',
    category: 'Thị trường',
    description:
      'Các quỹ đầu tư giải ngân trở lại mạnh mẽ, ưu tiên các startup có định hướng gọi vốn và tăng trưởng rõ ràng.',
    choices: [
      {
        id: 'ride_capital_boom_roadshow',
        label: 'Tổ chức Roadshow kết nối các quỹ lớn',
        description: 'Tốn chi phí quan hệ nhà đầu tư nhưng nâng bội số định giá và gắn kết CFO.',
        impactHint: '+$10K Chi phí quý, +0.25x Định giá, +8 Loyalty CFO · Chuyển pha: Bùng nổ Vốn',
        effect: {
          burnDelta: 10_000,
          valuationMultiplierDelta: 0.25,
          executiveLoyaltyDeltas: { CFO: 8 },
          marketSentimentOverride: 'capital_boom',
        },
      },
      {
        id: 'raise_warm_pre_commitment',
        label: 'Chốt cam kết vốn sớm với nhà đầu tư hiện hữu',
        description: 'Nhận ngay tiền mặt bổ sung, đổi lại pha loãng nhẹ cổ phần.',
        impactHint: '+$40K Tiền mặt, -2% Cổ phần · Chuyển pha: Bùng nổ Vốn',
        effect: {
          cashDelta: 40_000,
          equityDelta: -2,
          marketSentimentOverride: 'capital_boom',
        },
      },
      {
        id: 'reinvest_product_moat',
        label: 'Từ chối chạy theo vốn, dồn lực xây hào lũy sản phẩm',
        description: 'Cải thiện chất lượng và trả bớt nợ kỹ thuật để đón sóng công nghệ.',
        impactHint: '+5 Chất lượng SP, -10 Nợ kỹ thuật, +3 Tinh thần · Chuyển pha: Sóng Công nghệ',
        effect: {
          productDelta: 5,
          techDebtDelta: -10,
          moraleDelta: 3,
          marketSentimentOverride: 'tech_wave',
        },
      },
    ],
  },
  {
    id: 'market_shift_macro_caution',
    title: 'Thị trường Chuyển pha Thắt chặt Thanh khoản',
    category: 'Thị trường',
    description:
      'Nhà đầu tư và khách hàng chuyển sang ưu tiên hiệu quả dòng tiền, cắt giảm các khoản chi thử nghiệm.',
    choices: [
      {
        id: 'shift_profitability_discipline',
        label: 'Siết chi phí vận hành theo kỷ luật dòng tiền',
        description: 'Giảm burn nền và củng cố niềm tin của CFO dù tinh thần giảm nhẹ.',
        impactHint: '-$6K Burn nền, -3 Tinh thần, +8 Loyalty CFO · Chuyển pha: Vĩ mô Thận trọng',
        effect: {
          baseBurnDelta: -6_000,
          moraleDelta: -3,
          executiveLoyaltyDeltas: { CFO: 8 },
          marketSentimentOverride: 'macro_caution',
        },
      },
      {
        id: 'defend_retention_value',
        label: 'Tập trung giữ chân khách trả phí cao & dọn nợ kỹ thuật',
        description: 'Tăng ARPU và độ ổn định hệ thống, chấp nhận mất nhẹ khách nhỏ.',
        impactHint: '+4% ARPU, -4% Người dùng, -8 Nợ kỹ thuật · Chuyển pha: Vĩ mô Thận trọng',
        effect: {
          arpuMultiplier: 1.04,
          usersMultiplier: 0.96,
          techDebtDelta: -8,
          marketSentimentOverride: 'macro_caution',
        },
      },
      {
        id: 'contrarian_market_grab',
        label: 'Đi ngược đám đông: đốt ngân sách chiếm thị phần khi đối thủ co cụm',
        description: 'Tốn chi phí quý để kéo người dùng mới và ép doanh thu đối thủ dẫn đầu.',
        impactHint: '+$16K Chi phí quý, +10% Users, -3 Tinh thần, -7% DT đối thủ đầu · Chuyển pha: Sóng Công nghệ',
        effect: {
          burnDelta: 16_000,
          usersMultiplier: 1.1,
          moraleDelta: -3,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.93,
            reactionLabel: 'Bị chiếm thị phần khi co cụm phòng thủ',
          },
          marketSentimentOverride: 'tech_wave',
        },
      },
    ],
  },
  ...INDUSTRY_EVENTS,
];

export interface EventPickContext {
  industry?: IndustryId;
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
      {
        id: 'mediate_split_roadmap',
        label: 'Điều phối cân bằng: 50% xử lý nợ kỹ thuật, 50% chiến dịch chọn lọc',
        description: 'Giảm xung đột nội bộ giữa hai lãnh đạo, giữ tăng trưởng vừa phải và ổn định.',
        impactHint: '+4 Chất lượng SP, +8% Người dùng, +$7K Chi phí quý, +4 Trung thành CTO & CMO',
        effect: {
          productDelta: 4,
          usersMultiplier: 1.08,
          burnDelta: 7_000,
          executiveLoyaltyDeltas: { CTO: 4, CMO: 4 },
        },
      },
    ],
  };
}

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

export function buildConsequenceEvent(
  consequence: PendingConsequence,
  competitors: Competitor[],
  difficulty: DifficultyLevel = 'standard',
  currentValuation?: number,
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
      const offerAmount =
        typeof currentValuation === 'number' &&
        Number.isFinite(currentValuation) &&
        currentValuation > 0
          ? Math.max(0, Math.round(currentValuation * discountFactor))
          : undefined;
      const offerText =
        offerAmount !== undefined
          ? `${formatShortUsd(offerAmount)} (-${discountPct}% định giá hiện tại)`
          : `mức chiết khấu -${discountPct}%`;
      return {
        id: 'consequence_distressed_buyout',
        title: `${buyerName} gửi đề nghị thâu tóm giá thấp`,
        category: 'Đối thủ',
        causalLink,
        description: `Nhận thấy quỹ tiền mặt hoặc tinh thần của bạn đang suy yếu, ${buyerName} (${rival?.personality === 'deep_pocket' ? 'Giàu vốn' : 'Đối thủ lớn'}) đề nghị mua lại công ty ngay với giá ${offerText}.`,
        choices: [
          {
            id: 'accept_distressed_exit',
            label:
              offerAmount !== undefined
                ? `Chấp nhận bán lại (${formatShortUsd(offerAmount)} · -${discountPct}%) để chốt thoái vốn`
                : `Chấp nhận bán lại (-${discountPct}% định giá) để chốt thoái vốn`,
            description:
              offerAmount !== undefined
                ? `Kết thúc ván ngay với trạng thái M&A (Acquired) ở mức giá chốt ${formatShortUsd(offerAmount)} qua Exit Waterfall.`
                : `Kết thúc ván ngay với trạng thái M&A (Acquired) ở mức ${Math.round(discountFactor * 100)}% định giá hiện tại.`,
            impactHint:
              offerAmount !== undefined
                ? `Kết thúc ván ngay · M&A ${formatShortUsd(offerAmount)} (-${discountPct}%)`
                : `Kết thúc ván ngay · M&A (-${discountPct}% định giá)`,
            effect: {
              immediateExitTier: 'acquisition',
              exitValuationDiscount: discountFactor,
              ...(offerAmount !== undefined ? { exitDealValue: offerAmount } : {}),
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

    case 'consequence_rival_counterstrike': {
      const rivalName = rival?.name ?? 'Đối thủ dẫn đầu';
      return {
        id: 'consequence_rival_counterstrike',
        title: `${rivalName} mở chiến dịch phản công toàn diện`,
        category: 'Đối thủ',
        causalLink,
        description: `Trước đà tăng trưởng hoặc đòn săn nhân sự của bạn, ${rivalName} tung gói ưu đãi giữ khách và giành lại hợp đồng trọng điểm.`,
        choices: [
          {
            id: 'counterstrike_match_defense',
            label: 'Tăng ngân sách phòng thủ & giữ chân khách hàng',
            description: 'Chặn đứng đà phản công của đối thủ nhưng tốn chi phí quý và sức đội ngũ.',
            impactHint: '+$14K Chi phí quý, -3 Tinh thần, -8% DT đối thủ đầu',
            effect: {
              burnDelta: 14_000,
              moraleDelta: -3,
              rivalEffect: {
                target: 'leader',
                revenueMultiplier: 0.92,
                reactionLabel: 'Bị chặn đứng đợt phản công',
              },
            },
          },
          {
            id: 'counterstrike_lock_enterprise',
            label: 'Khóa gói doanh nghiệp trả trước theo đề xuất CMO',
            description: 'Thu tiền mặt và tăng ARPU nhưng mất nhẹ nhóm khách nhỏ.',
            impactHint: '+$15K Tiền mặt, +4% ARPU, -5% Người dùng, +6 Loyalty CMO',
            effect: {
              cashDelta: 15_000,
              arpuMultiplier: 1.04,
              usersMultiplier: 0.95,
              executiveLoyaltyDeltas: { CMO: 6 },
            },
          },
          {
            id: 'counterstrike_absorb_focus',
            label: 'Không chạy đua chi phí, tập trung nâng cấp sản phẩm',
            description: 'Nhường một phần thị phần ngắn hạn cho đối thủ để giữ tinh thần và chất lượng SP.',
            impactHint: '-7% Người dùng, +3 Chất lượng SP, +2 Tinh thần, +7% DT đối thủ đầu',
            effect: {
              usersMultiplier: 0.93,
              productDelta: 3,
              moraleDelta: 2,
              rivalEffect: {
                target: 'leader',
                revenueMultiplier: 1.07,
                reactionLabel: 'Giành lại thị phần sau đợt phản công',
              },
            },
          },
        ],
      };
    }

    case 'consequence_clevel_strategy_clash':
      return {
        id: 'consequence_clevel_strategy_clash',
        title: 'Xung đột Chiến lược Ban Điều hành C-Level',
        category: 'Nội bộ',
        causalLink,
        description:
          'Áp lực dòng tiền, nợ kỹ thuật hoặc bất đồng định hướng khiến các lãnh đạo C-Level tranh cãi gay gắt về thứ tự ưu tiên quý này.',
        choices: [
          {
            id: 'clash_back_cfo_discipline',
            label: 'Ủng hộ CFO — Siết kỷ luật chi tiêu & burn nền',
            description: 'Hạ chi phí cố định và tăng gắn kết CFO nhưng giảm nhẹ tăng trưởng và loyalty CMO.',
            impactHint: '-$5K Burn nền, -4% Người dùng, +12 Loyalty CFO, -8 Loyalty CMO',
            effect: {
              baseBurnDelta: -5_000,
              usersMultiplier: 0.96,
              executiveLoyaltyDeltas: { CFO: 12, CMO: -8 },
            },
          },
          {
            id: 'clash_back_cto_architecture',
            label: 'Ủng hộ CTO — Dồn lực vá kiến trúc & giảm nợ kỹ thuật',
            description: 'Tăng chất lượng SP và giảm mạnh nợ kỹ thuật nhưng tốn chi phí quý.',
            impactHint: '+$10K Chi phí quý, +5 Chất lượng SP, -15 Nợ kỹ thuật, +12 Loyalty CTO, -6 Loyalty CFO',
            effect: {
              burnDelta: 10_000,
              productDelta: 5,
              techDebtDelta: -15,
              executiveLoyaltyDeltas: { CTO: 12, CFO: -6 },
            },
          },
          {
            id: 'clash_compromise_charter',
            label: 'Thỏa hiệp phân bổ ngân sách đồng đều cho cả ba khối',
            description: 'Chi thêm tiền mặt để hạ nhiệt nội bộ và giữ loyalty toàn ban điều hành.',
            impactHint: '-$14K Tiền mặt, +5 Tinh thần, -6 Nợ kỹ thuật, +6 Loyalty CTO/CMO/CFO',
            effect: {
              cashDelta: -14_000,
              moraleDelta: 5,
              techDebtDelta: -6,
              executiveLoyaltyDeltas: { CTO: 6, CMO: 6, CFO: 6 },
            },
          },
        ],
      };

    case 'consequence_tech_debt_credibility': {
      const rivalName = rival?.name ?? 'Đối thủ dẫn đầu';
      return {
        id: 'consequence_tech_debt_credibility',
        title: `${rivalName} khai thác lỗ hổng ổn định hệ thống`,
        category: 'Đối thủ',
        causalLink,
        description: `Nợ kỹ thuật tích tụ sau những đợt chạy nước rút bị ${rivalName} đem ra so sánh trực tiếp trước khách hàng doanh nghiệp.`,
        choices: [
          {
            id: 'credibility_public_hardening',
            label: 'Công bố lộ trình khắc phục & bơm ngân sách gia cố hạ tầng',
            description: 'Giảm mạnh nợ kỹ thuật và lấy lại niềm tin CTO.',
            impactHint: '+$12K Chi phí quý, +4 Chất lượng SP, -18 Nợ kỹ thuật, +8 Loyalty CTO',
            effect: {
              burnDelta: 12_000,
              productDelta: 4,
              techDebtDelta: -18,
              executiveLoyaltyDeltas: { CTO: 8 },
            },
          },
          {
            id: 'credibility_sla_rebate',
            label: 'Hoàn phí SLA cho khách lớn & tối ưu lõi ổn định',
            description: 'Giảm nhẹ doanh thu quý để giữ chân khách và kìm đối thủ.',
            impactHint: '-9% Doanh thu quý, +2 Tinh thần, -8 Nợ kỹ thuật, -5% DT đối thủ đầu',
            effect: {
              revenueMultiplier: 0.91,
              moraleDelta: 2,
              techDebtDelta: -8,
              rivalEffect: {
                target: 'leader',
                revenueMultiplier: 0.95,
                reactionLabel: 'Không lôi kéo được khách hàng doanh nghiệp',
              },
            },
          },
          {
            id: 'credibility_push_roadmap',
            label: 'Phớt lờ chỉ trích, tiếp tục đẩy tính năng thương mại',
            description: 'Không tốn chi phí quý nhưng mất khách và tích thêm nợ kỹ thuật.',
            impactHint: '-7% Người dùng, -5 Tinh thần, +6 Nợ kỹ thuật, -10 Loyalty CTO',
            effect: {
              usersMultiplier: 0.93,
              moraleDelta: -5,
              techDebtDelta: 6,
              executiveLoyaltyDeltas: { CTO: -10 },
            },
          },
        ],
      };
    }
  }
}

const RECENT_EVENT_COOLDOWN = 5;

function shuffleEventChoices(
  event: MarketEvent,
  rng: () => number,
): MarketEvent {
  if (event.id === 'midgame_acquisition_offer' || event.choices.length <= 1) {
    return event;
  }
  const choices = [...event.choices];
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return { ...event, choices };
}

export function pickMarketEvent(
  seenEventIds: string[],
  preferredCategories: EventCategory[] = [],
  rng: () => number = Math.random,
  context: EventPickContext = {},
): { event: MarketEvent; nextSeenIds: string[] } {
  const isEligible = (e: MarketEvent) => {
    if (e.industryFilter && e.industryFilter.length > 0) {
      if (!context.industry || !e.industryFilter.includes(context.industry)) {
        return false;
      }
    }
    if (e.id === 'midgame_acquisition_offer') {
      return (context.quarter ?? 1) >= 6 && (context.valuation ?? 0) >= 2_500_000;
    }
    if (e.id === 'burn_rate_audit') {
      return (context.lastQuarterBurn ?? 0) >= 85_000;
    }
    if (e.id.startsWith('rival_')) {
      const hasRival = (context.competitors ?? []).some((c) => !c.isAcquired);
      if (!hasRival) return false;
      const q = context.quarter ?? 1;
      if (e.id === 'rival_price_war_blitz' || e.id === 'rival_launch_clash') {
        return q >= 2;
      }
      if (e.id === 'rival_talent_poach_raid' || e.id === 'rival_pr_smear_campaign') {
        return q >= 4;
      }
      if (e.id === 'rival_key_account_battle' || e.id === 'rival_channel_exclusivity') {
        return q >= 5;
      }
      if (e.id === 'rival_patent_fud_notice') {
        return q >= 7;
      }
    }
    if (e.id === 'early_design_partner_cohort') {
      return (context.quarter ?? 1) <= 6;
    }
    if (e.id === 'late_regional_expansion') {
      return (context.quarter ?? 1) >= 8;
    }
    if (e.id.startsWith('market_shift_')) {
      return (context.quarter ?? 1) >= 5;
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
      event: shuffleEventChoices(poachingEvent, rng),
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
  const recentIds = seenEventIds.slice(-RECENT_EVENT_COOLDOWN);
  const cooledPool = eligibleAll.filter((e) => !recentIds.includes(e.id));
  const basePool =
    unseen.length > 0
      ? unseen
      : cooledPool.length > 0
        ? cooledPool
        : eligibleAll;

  const industryPool = context.industry
    ? basePool.filter((e) => e.industryFilter?.includes(context.industry!))
    : [];
  const preferredPool =
    preferredCategories.length > 0
      ? basePool.filter((e) => preferredCategories.includes(e.category))
      : [];

  const roll = rng();
  let pool = basePool;
  if (industryPool.length > 0 && roll < 0.26) {
    pool = industryPool;
  } else if (preferredPool.length > 0 && roll < 0.6) {
    pool = preferredPool;
  }

  const index = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  let chosen = pool[index];
  if (
    chosen.id === 'midgame_acquisition_offer' &&
    typeof context.valuation === 'number' &&
    Number.isFinite(context.valuation) &&
    context.valuation > 0
  ) {
    const offerAmount = Math.max(0, Math.round(context.valuation * 1.1));
    chosen = {
      ...chosen,
      description: `Một tập đoàn công nghệ khu vực gửi thư đề nghị mua lại toàn bộ startup của bạn với giá ${formatShortUsd(offerAmount)} (+10% định giá hiện tại).`,
      choices: chosen.choices.map((c) =>
        c.id === 'accept_early_exit'
          ? {
              ...c,
              label: `Chấp nhận bán công ty (${formatShortUsd(offerAmount)}) & Chốt lời ngay`,
              description: `Kết thúc hành trình ngay với trạng thái M&A (Acquired) tại giá thương vụ ${formatShortUsd(offerAmount)} qua Exit Waterfall.`,
              impactHint: `Kết thúc ván ngay · M&A ${formatShortUsd(offerAmount)}`,
              effect: {
                immediateExitTier: 'acquisition',
                exitDealValue: offerAmount,
              },
            }
          : c,
      ),
    };
  }
  const nextSeenIds =
    unseen.length > 0
      ? [...seenEventIds, chosen.id]
      : Array.from(new Set([...recentIds, chosen.id]));

  return { event: shuffleEventChoices(chosen, rng), nextSeenIds };
}
