import type { MarketEvent } from './types.js';

export const INDUSTRY_EVENTS: MarketEvent[] = [
  // ==========================================
  // FinTech (18)
  // ==========================================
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
  {
    id: 'fintech_pci_dss_audit',
    title: 'Tái thẩm định chuẩn bảo mật PCI-DSS cấp 1',
    category: 'Nội bộ',
    industryFilter: ['fintech'],
    description:
      'Các đối tác thẻ quốc tế yêu cầu hoàn tất đánh giá bảo mật PCI-DSS định kỳ để duy trì cổng thanh toán.',
    choices: [
      {
        id: 'full_pci_remediation',
        label: 'Thuê kiểm toán độc lập & vá toàn bộ lỗ hổng',
        description: 'Tốn chi phí quý và giảm nợ kỹ thuật nhưng nâng cao độ tin cậy hệ thống.',
        impactHint: '+$22K Chi phí quý, -4 Tinh thần, -6 Nợ kỹ thuật',
        effect: { burnDelta: 22_000, moraleDelta: -4, techDebtDelta: -6 },
      },
      {
        id: 'internal_compliance_sprint',
        label: 'Tự kiểm tra nội bộ & hoãn tính năng mới',
        description: 'Giữ ngân sách nhưng đội kỹ thuật quá tải và tiến độ sản phẩm chậm lại.',
        impactHint: '-6 Tinh thần, -3 Chất lượng SP, -4 Nợ kỹ thuật',
        effect: { moraleDelta: -6, productDelta: -3, techDebtDelta: -4 },
      },
      {
        id: 'managed_vault_tokenization',
        label: 'Chuyển lưu trữ thẻ sang dịch vụ tokenization bên thứ 3',
        description: 'Giảm gánh nặng kiểm toán nhưng tăng nhẹ chi phí nền hàng quý.',
        impactHint: '+$8K Burn nền, -3 Tinh thần',
        effect: { baseBurnDelta: 8_000, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'fintech_napas_qr_fee_war',
    title: 'Đối thủ miễn phí chuyển khoản & QR merchant',
    category: 'Đối thủ',
    industryFilter: ['fintech'],
    description:
      'Một ví điện tử lớn tung chiến dịch hoàn tiền và miễn 100% phí QR cho các cửa hàng bán lẻ.',
    choices: [
      {
        id: 'match_zero_qr_fee',
        label: 'Miễn phí QR có điều kiện cho merchant đạt doanh số',
        description: 'Giữ chân người dùng nhưng giảm doanh thu quý và tốn chi phí vận hành.',
        impactHint: '-10% Doanh thu quý, +6% Người dùng, -2 Tinh thần',
        effect: { revenueMultiplier: 0.9, usersMultiplier: 1.06, moraleDelta: -2 },
      },
      {
        id: 'upsell_instant_settlement',
        label: 'Tập trung bán gói đối soát & giải ngân tức thì T+0',
        description: 'Chấp nhận mất nhóm khách nhỏ nhạy giá để nâng ARPU tệp SME.',
        impactHint: '-5% Người dùng, +6% ARPU, +2 Chất lượng SP',
        effect: { usersMultiplier: 0.95, arpuMultiplier: 1.06, productDelta: 2 },
      },
      {
        id: 'targeted_cashback_counter',
        label: 'Tung hoàn tiền có mục tiêu đánh vào tệp khách của đối thủ đầu',
        description: 'Chi ngân sách marketing để giữ thị phần và kìm đà tăng đối thủ dẫn đầu.',
        impactHint: '+$14K Chi phí quý, +5% Người dùng, -7% DT đối thủ đầu',
        effect: {
          burnDelta: 14_000,
          usersMultiplier: 1.05,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.93,
            reactionLabel: 'Bị chia sẻ thị phần QR bán lẻ',
          },
        },
      },
    ],
  },
  {
    id: 'fintech_sme_credit_scoring',
    title: 'Nhu cầu vay vốn lưu động SME tăng cao',
    category: 'Khách hàng',
    industryFilter: ['fintech'],
    description:
      'Nhiều hộ kinh doanh trên nền tảng muốn mở hạn mức ứng trước doanh thu dựa trên lịch sử giao dịch.',
    choices: [
      {
        id: 'partner_bank_balance_sheet',
        label: 'Kết nối ngân hàng cấp vốn, mình chỉ thu phí chấm điểm',
        description: 'Không chịu rủi ro bảng cân đối, tăng nhẹ ARPU và mở rộng khách hàng.',
        impactHint: '+$14K Chi phí quý, +4% ARPU, +3% Người dùng',
        effect: { burnDelta: 14_000, arpuMultiplier: 1.04, usersMultiplier: 1.03 },
      },
      {
        id: 'pilot_micro_advance_book',
        label: 'Tự ứng vốn quy mô nhỏ cho nhóm khách uy tín nhất',
        description: 'Lợi nhuận cao nhưng rút bớt tiền mặt dự trữ trong quý.',
        impactHint: '-$16K Tiền mặt, +3% ARPU, +0.1x Định giá',
        effect: { cashDelta: -16_000, arpuMultiplier: 1.03, valuationMultiplierDelta: 0.1 },
      },
      {
        id: 'decline_credit_focus_saas',
        label: 'Từ chối làm tín dụng, giữ thuần công cụ quản lý dòng tiền',
        description: 'Bảo toàn tiền mặt và giữ tinh thần đội ngũ tập trung sản phẩm lõi.',
        impactHint: '+3 Chất lượng SP, +3 Tinh thần, -3% Người dùng',
        effect: { productDelta: 3, moraleDelta: 3, usersMultiplier: 0.97 },
      },
    ],
  },
  {
    id: 'fintech_ekyc_regulation',
    title: 'Quy định mới về xác thực sinh trắc học eKYC',
    category: 'Thị trường',
    industryFilter: ['fintech'],
    description:
      'Quy định yêu cầu xác thực khuôn mặt và căn cước gắn chip cho mọi giao dịch giá trị cao.',
    choices: [
      {
        id: 'build_seamless_nfc_ekyc',
        label: 'Đầu tư SDK đọc NFC & tối ưu luồng xác thực 15 giây',
        description: 'Tốn chi phí tích hợp nhưng giữ tỷ lệ chuyển đổi và nâng chất lượng SP.',
        impactHint: '+$18K Chi phí quý, +4 Chất lượng SP, +3% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 18_000, productDelta: 4, usersMultiplier: 1.03, moraleDelta: -2 },
      },
      {
        id: 'basic_ekyc_rollout',
        label: 'Triển khai gói eKYC giá rẻ đúng chuẩn tối thiểu',
        description: 'Tiết kiệm chi phí nhưng trải nghiệm chậm khiến một số khách bỏ dở đăng ký.',
        impactHint: '-8% Người dùng, -3 Tinh thần',
        effect: { usersMultiplier: 0.92, moraleDelta: -3 },
      },
      {
        id: 'concierge_ekyc_support',
        label: 'Bố trí nhân viên hỗ trợ video call xác thực cho khách VIP',
        description: 'Giữ chân nhóm khách giá trị cao nhưng tăng chi phí vận hành quý.',
        impactHint: '+$8K Chi phí quý, +5% ARPU, -3 Tinh thần',
        effect: { burnDelta: 8_000, arpuMultiplier: 1.05, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'fintech_chargeback_wave',
    title: 'Làn sóng khiếu nại hoàn tiền (Chargeback)',
    category: 'Khách hàng',
    industryFilter: ['fintech'],
    description:
      'Một nhóm merchant ngành du lịch phá sản đột ngột làm phát sinh loạt yêu cầu hoàn tiền thẻ.',
    choices: [
      {
        id: 'absorb_dispute_reserve',
        label: 'Dùng quỹ dự phòng chi trả trước để giữ uy tín với tổ chức thẻ',
        description: 'Hao hụt tiền mặt nhưng giữ ổn định quan hệ đối tác và chất lượng dịch vụ.',
        impactHint: '-$22K Tiền mặt, -3 Tinh thần',
        effect: { cashDelta: -22_000, moraleDelta: -3 },
      },
      {
        id: 'hold_merchant_payouts',
        label: 'Tạm giữ 20% tiền đối soát của merchant rủi ro cao',
        description: 'Bảo vệ tiền mặt công ty nhưng nhiều merchant nhỏ bất bình rời bỏ.',
        impactHint: '+$8K Tiền mặt, -8% Người dùng, -4 Tinh thần',
        effect: { cashDelta: 8_000, usersMultiplier: 0.92, moraleDelta: -4 },
      },
      {
        id: 'automated_escrow_rules',
        label: 'Xây cơ chế ký quỹ tự động theo điểm rủi ro ngành hàng',
        description: 'Tốn chi phí kỹ thuật quý này để chuẩn hóa quản trị rủi ro dài hạn.',
        impactHint: '+$22K Chi phí quý, -4 Tinh thần',
        effect: { burnDelta: 22_000, moraleDelta: -4 },
      },
    ],
  },
  {
    id: 'fintech_cross_border_remit',
    title: 'Cơ hội mở cổng thanh toán xuyên biên giới',
    category: 'Thị trường',
    industryFilter: ['fintech'],
    description:
      'Nhu cầu thanh toán cho nhà cung cấp nước ngoài của doanh nghiệp xuất nhập khẩu tăng mạnh.',
    choices: [
      {
        id: 'launch_fx_corridor',
        label: 'Ký đối tác thanh toán quốc tế & thu phí chênh lệch tỷ giá',
        description: 'Mở nguồn doanh thu ARPU cao nhưng tốn chi phí pháp lý và vận hành.',
        impactHint: '+$16K Chi phí quý, +3% ARPU, +2% Người dùng',
        effect: { burnDelta: 16_000, arpuMultiplier: 1.03, usersMultiplier: 1.02 },
      },
      {
        id: 'invoice_referral_only',
        label: 'Chỉ làm trung gian giới thiệu nhận hoa hồng gọn nhẹ',
        description: 'Thu thêm tiền mặt an toàn mà không tăng gánh nặng tuân thủ.',
        impactHint: '+$6K Tiền mặt, -2% Người dùng, +1 Tinh thần',
        effect: { cashDelta: 6_000, usersMultiplier: 0.98, moraleDelta: 1 },
      },
      {
        id: 'focus_domestic_rail',
        label: 'Tạm gác quốc tế, tối ưu tốc độ thanh toán nội địa',
        description: 'Giảm chi phí vận hành và tăng sự hài lòng của khách hàng hiện tại.',
        impactHint: '-$3K Burn nền, -5% Người dùng, -2 Tinh thần',
        effect: { baseBurnDelta: -3_000, usersMultiplier: 0.95, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'fintech_ledger_reconciliation_bug',
    title: 'Lỗi lệch sổ cái đối soát cuối ngày',
    category: 'Nội bộ',
    industryFilter: ['fintech'],
    description:
      'Đội tài chính phát hiện sai số làm tròn giữa hệ thống ví và báo cáo ngân hàng đối tác.',
    choices: [
      {
        id: 'halt_and_rebuild_ledger',
        label: 'Tạm dừng tính năng mới, viết lại module sổ cái chuẩn kép',
        description: 'Giảm nợ kỹ thuật rõ rệt nhưng tốn chi phí và làm đội ngũ căng thẳng.',
        impactHint: '+$10K Chi phí quý, -10 Nợ kỹ thuật, +5 Chất lượng SP, -4 Tinh thần',
        effect: { burnDelta: 10_000, techDebtDelta: -10, productDelta: 5, moraleDelta: -4 },
      },
      {
        id: 'manual_ops_reconcile',
        label: 'Tăng ca đối soát thủ công hằng đêm để tránh gián đoạn',
        description: 'Không tốn tiền phát triển ngay nhưng tinh thần đội ngũ giảm mạnh.',
        impactHint: '-9 Tinh thần, +4 Nợ kỹ thuật',
        effect: { moraleDelta: -9, techDebtDelta: 4 },
      },
      {
        id: 'outsource_finops_audit',
        label: 'Thuê chuyên gia FinOps rà soát & tự động hóa đối chiếu',
        description: 'Chi phí thuê ngoài vừa phải, bảo toàn tinh thần và nâng chất lượng.',
        impactHint: '+$16K Chi phí quý, +2 Chất lượng SP, -2 Tinh thần',
        effect: { burnDelta: 16_000, productDelta: 2, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'fintech_rival_acquires_pos',
    title: 'Đối thủ thâu tóm chuỗi máy quẹt thẻ POS',
    category: 'Đối thủ',
    industryFilter: ['fintech'],
    description:
      'Đối thủ lớn vừa mua lại mạng lưới 15.000 điểm bán lẻ POS để khóa chặt dòng tiền offline.',
    choices: [
      {
        id: 'softpos_mobile_counter',
        label: 'Tung giải pháp SoftPOS biến điện thoại thành máy quẹt thẻ',
        description: 'Phản công nhanh với chi phí phát triển vừa phải và thu hút khách mới.',
        impactHint: '+$18K Chi phí quý, +4% Người dùng, +2 Chất lượng SP',
        effect: { burnDelta: 18_000, usersMultiplier: 1.04, productDelta: 2 },
      },
      {
        id: 'ally_erp_software_vendors',
        label: 'Liên minh với các phần mềm bán hàng để giành lại điểm bán',
        description: 'Chia sẻ doanh thu nhẹ nhưng kìm hãm được đối thủ dẫn đầu.',
        impactHint: '+$8K Chi phí quý, +5% Người dùng, -8% DT đối thủ đầu',
        effect: {
          burnDelta: 8_000,
          usersMultiplier: 1.05,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.92,
            reactionLabel: 'Bị phần mềm bán hàng ưu tiên tích hợp đối thủ',
          },
        },
      },
      {
        id: 'double_down_online_b2b',
        label: 'Rút khỏi mặt trận offline, tập trung thu hộ B2B online',
        description: 'Bảo toàn biên lợi nhuận và tinh thần, chấp nhận mất tệp bán lẻ nhỏ.',
        impactHint: '-5% Người dùng, +4% ARPU, -2 Tinh thần',
        effect: { usersMultiplier: 0.95, arpuMultiplier: 1.04, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'fintech_superapp_distribution',
    title: 'Siêu ứng dụng đề xuất tích hợp Mini-App',
    category: 'Thị trường',
    industryFilter: ['fintech'],
    description:
      'Một siêu ứng dụng có 20 triệu người dùng mời đưa dịch vụ tài chính của bạn vào hệ sinh thái Mini-App.',
    choices: [
      {
        id: 'deep_miniapp_launch',
        label: 'Đầu tư Mini-App & chấp nhận chia 15% phí giao dịch',
        description: 'Bùng nổ người dùng mới nhưng giảm nhẹ biên doanh thu trên mỗi giao dịch.',
        impactHint: '+$14K Chi phí quý, +6% Người dùng, -4% ARPU',
        effect: { burnDelta: 14_000, usersMultiplier: 1.06, arpuMultiplier: 0.96 },
      },
      {
        id: 'brand_referral_banner',
        label: 'Chỉ đặt liên kết giới thiệu nhẹ, giữ user về app chính',
        description: 'Tăng trưởng vừa phải và giữ toàn quyền kiểm soát dữ liệu khách hàng.',
        impactHint: '+$16K Chi phí quý, +2% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 16_000, usersMultiplier: 1.02, moraleDelta: -2 },
      },
      {
        id: 'decline_stay_independent',
        label: 'Từ chối phụ thuộc nền tảng lớn, dồn lực kênh trực tiếp',
        description: 'Không mất phí chia sẻ nhưng bỏ lỡ cơ hội mở rộng nhanh.',
        impactHint: '+3 Tinh thần, -3% Người dùng, +3% ARPU',
        effect: { moraleDelta: 3, usersMultiplier: 0.97, arpuMultiplier: 1.03 },
      },
    ],
  },
  {
    id: 'fintech_compliance_officer_exit',
    title: 'Trưởng phòng Tuân thủ (Compliance) xin nghỉ việc',
    category: 'Nội bộ',
    industryFilter: ['fintech'],
    description:
      'Áp lực hồ sơ pháp lý liên tục khiến nhân sự phụ trách tuân thủ chủ chốt nộp đơn xin nghỉ.',
    choices: [
      {
        id: 'hire_senior_compliance_lead',
        label: 'Tuyển gấp Giám đốc Tuân thủ từ ngân hàng lớn',
        description: 'Tăng chi phí lương cố định nhưng bảo đảm an toàn pháp lý và tinh thần team.',
        impactHint: '+$7K Burn nền, +2 Chất lượng SP, -2 Tinh thần',
        effect: { baseBurnDelta: 7_000, productDelta: 2, moraleDelta: -2 },
      },
      {
        id: 'retainer_law_firm',
        label: 'Thuê hãng luật tài chính cố vấn theo quý',
        description: 'Tránh tăng lương cố định dài hạn nhưng tốn chi phí tư vấn ngay.',
        impactHint: '+$12K Chi phí quý, +2 Chất lượng SP, -2 Tinh thần',
        effect: { burnDelta: 12_000, productDelta: 2, moraleDelta: -2 },
      },
      {
        id: 'rotate_ops_cover_compliance',
        label: 'Chia việc tuân thủ cho nhóm Vận hành kiêm nhiệm',
        description: 'Tiết kiệm ngân sách nhưng tăng rủi ro sai sót và làm đội ngũ mệt mỏi.',
        impactHint: '-6 Tinh thần, -3 Chất lượng SP',
        effect: { moraleDelta: -6, productDelta: -3 },
      },
    ],
  },
  {
    id: 'fintech_open_banking_api',
    title: 'Xu hướng Open Banking mở kết nối tài khoản',
    category: 'Đối thủ',
    industryFilter: ['fintech'],
    description:
      'Nhiều đối thủ bắt đầu cho phép khách hàng liên kết đồng bộ số dư từ 15 ngân hàng chỉ qua 1 chạm.',
    choices: [
      {
        id: 'ship_open_banking_aggregator',
        label: 'Tích hợp bộ tổng hợp tài khoản Open Banking mới nhất',
        description: 'Tăng sức cạnh tranh sản phẩm và thu hút khách hàng doanh nghiệp.',
        impactHint: '+$18K Chi phí quý, +5 Chất lượng SP, +4% Người dùng, -3 Tinh thần',
        effect: { burnDelta: 18_000, productDelta: 5, usersMultiplier: 1.04, moraleDelta: -3 },
      },
      {
        id: 'build_niche_accounting_sync',
        label: 'Ưu tiên đồng bộ sâu với phần mềm kế toán thay vì đa ngân hàng',
        description: 'Tăng ARPU tệp SME nhưng mất một phần khách cá nhân.',
        impactHint: '+6% ARPU, -4% Người dùng, +2 Chất lượng SP',
        effect: { arpuMultiplier: 1.06, usersMultiplier: 0.96, productDelta: 2 },
      },
      {
        id: 'partner_aggregator_startup',
        label: 'Hợp tác chia sẻ phí API với 1 startup hạ tầng ngân hàng',
        description: 'Ra mắt nhanh không tốn nhiều chi phí trước, tăng nhẹ chi phí nền.',
        impactHint: '+$4K Burn nền, +4% Người dùng, +2 Chất lượng SP',
        effect: { baseBurnDelta: 4_000, usersMultiplier: 1.04, productDelta: 2 },
      },
    ],
  },
  {
    id: 'fintech_payroll_disbursement_pitch',
    title: 'Đấu thầu gói chi hộ lương doanh nghiệp 2.000 nhân sự',
    category: 'Khách hàng',
    industryFilter: ['fintech'],
    description:
      'Một công ty sản xuất lớn cần hệ thống chi lương tự động và ứng lương linh hoạt cho công nhân.',
    choices: [
      {
        id: 'custom_hr_payroll_bridge',
        label: 'Tùy biến kết nối phần mềm chấm công để chốt hợp đồng',
        description: 'Thu tiền ký kết ngay và mở rộng lượng người dùng nhưng đội kỹ thuật vất vả.',
        impactHint: '+$14K Tiền mặt, +4% Người dùng, -2 Tinh thần',
        effect: { cashDelta: 14_000, usersMultiplier: 1.04, moraleDelta: -2 },
      },
      {
        id: 'standard_batch_payout_only',
        label: 'Chào gói chi hộ chuẩn với mức phí cạnh tranh',
        description: 'Giữ nhịp vận hành nhẹ nhàng và cải thiện nhẹ doanh thu định kỳ.',
        impactHint: '+4% ARPU, +3% Người dùng, +2 Tinh thần',
        effect: { arpuMultiplier: 1.04, usersMultiplier: 1.03, moraleDelta: 2 },
      },
      {
        id: 'add_earned_wage_access',
        label: 'Tặng kèm tính năng ứng lương sớm để tăng tỷ lệ giữ chân',
        description: 'Chi phí triển khai vừa phải nhưng nâng mạnh giá trị sản phẩm.',
        impactHint: '+$16K Chi phí quý, +2% ARPU, -3 Tinh thần',
        effect: { burnDelta: 16_000, arpuMultiplier: 1.02, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'fintech_cloud_dr_drill',
    title: 'Diễn tập thảm họa hạ tầng thanh toán (DR Drill)',
    category: 'Nội bộ',
    industryFilter: ['fintech'],
    description:
      'Ngân hàng đối tác yêu cầu kiểm thử khả năng chuyển vùng dự phòng trong dưới 5 phút khi mất kết nối.',
    choices: [
      {
        id: 'active_active_failover',
        label: 'Đầu tư cụm dự phòng Active-Active đa vùng',
        description: 'Tăng chi phí nền nhưng đạt chuẩn ngân hàng và giảm rủi ro sự cố.',
        impactHint: '+$5K Burn nền, +6 Chất lượng SP, -6 Nợ kỹ thuật',
        effect: { baseBurnDelta: 5_000, productDelta: 6, techDebtDelta: -6 },
      },
      {
        id: 'weekend_manual_drill',
        label: 'Tổ chức diễn tập chuyển mạch thủ công vào cuối tuần',
        description: 'Đáp ứng bài kiểm tra với chi phí thấp nhưng nhân sự mất ngày nghỉ.',
        impactHint: '+$4K Chi phí quý, +2 Chất lượng SP, -6 Tinh thần',
        effect: { burnDelta: 4_000, productDelta: 2, moraleDelta: -6 },
      },
      {
        id: 'defer_full_failover',
        label: 'Chỉ cam kết khắc phục sự cố trong 4 giờ bằng bản sao lưu',
        description: 'Tiết kiệm hạ tầng nhưng một số đối tác doanh nghiệp e ngại.',
        impactHint: '-4% Người dùng, -3 Chất lượng SP, +2 Tinh thần',
        effect: { usersMultiplier: 0.96, productDelta: -3, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'fintech_card_network_rebate',
    title: 'Tổ chức thẻ quốc tế đề xuất gói đồng tài trợ hoàn tiền',
    category: 'Đối thủ',
    industryFilter: ['fintech'],
    description:
      'Mạng lưới thẻ muốn đồng tài trợ 50% chiến dịch kích cầu thanh toán không tiền mặt trong quý.',
    choices: [
      {
        id: 'co_fund_cashback_campaign',
        label: 'Góp ngân sách đối ứng chạy chiến dịch kích cầu lớn',
        description: 'Thu hút lượng lớn người dùng mới và kìm chế đối thủ cạnh tranh.',
        impactHint: '+$14K Chi phí quý, +8% Người dùng, -6% DT đối thủ đầu',
        effect: {
          burnDelta: 14_000,
          usersMultiplier: 1.08,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.94,
            reactionLabel: 'Bị hút lưu lượng giao dịch thẻ',
          },
        },
      },
      {
        id: 'premium_travel_card_perk',
        label: 'Dồn ưu đãi cho nhóm khách chi tiêu cao & doanh nhân',
        description: 'Cải thiện mạnh ARPU mà không tốn quá nhiều ngân sách marketing.',
        impactHint: '+$14K Chi phí quý, +4% ARPU, +2 Tinh thần',
        effect: { burnDelta: 14_000, arpuMultiplier: 1.04, moraleDelta: 2 },
      },
      {
        id: 'skip_promo_focus_margin',
        label: 'Không chạy hoàn tiền, nhận phí hỗ trợ kỹ thuật tích hợp',
        description: 'Thu thêm tiền mặt trực tiếp và giữ đội ngũ ổn định.',
        impactHint: '+$6K Tiền mặt, -2% Người dùng',
        effect: { cashDelta: 6_000, usersMultiplier: 0.98 },
      },
    ],
  },

  // ==========================================
  // SaaS / AI (18)
  // ==========================================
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
  {
    id: 'saas_ai_hallucination_incident',
    title: 'Sự cố AI trả lời sai dữ liệu khách hàng lớn',
    category: 'Khách hàng',
    industryFilter: ['saas_ai'],
    description:
      'Trợ lý AI tạo báo cáo tài chính nhầm số liệu cho một khách hàng lớn, gây tranh cãi về độ tin cậy.',
    choices: [
      {
        id: 'build_guardrail_evals',
        label: 'Xây lớp kiểm chứng trích dẫn & bộ test tự động (Evals)',
        description: 'Tốn chi phí kỹ thuật quý này nhưng nâng rõ rệt chất lượng AI và niềm tin.',
        impactHint: '+$22K Chi phí quý, -3 Tinh thần, -4 Nợ kỹ thuật',
        effect: { burnDelta: 22_000, moraleDelta: -3, techDebtDelta: -4 },
      },
      {
        id: 'human_in_loop_review',
        label: 'Bổ sung bước kiểm duyệt thủ công cho các báo cáo quan trọng',
        description: 'Giữ chân khách lớn nhưng đội ngũ vận hành phải gánh thêm áp lực.',
        impactHint: '+$6K Chi phí quý, -6 Tinh thần, +2 Chất lượng SP',
        effect: { burnDelta: 6_000, moraleDelta: -6, productDelta: 2 },
      },
      {
        id: 'add_disclaimer_keep_speed',
        label: 'Thêm cảnh báo miễn trừ trách nhiệm, giữ nguyên tốc độ ra tính năng',
        description: 'Không tốn chi phí nhưng một số khách hàng doanh nghiệp mất niềm tin.',
        impactHint: '-7% Người dùng, -3 Chất lượng SP, -2 Tinh thần',
        effect: { usersMultiplier: 0.93, productDelta: -3, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'saas_seat_based_to_usage_pricing',
    title: 'Khách hàng đòi chuyển giá theo lượt dùng (Usage-based)',
    category: 'Thị trường',
    industryFilter: ['saas_ai'],
    description:
      'Nhiều doanh nghiệp cắt giảm nhân sự nên muốn trả tiền theo lượng tác vụ AI thay vì số tài khoản.',
    choices: [
      {
        id: 'hybrid_seat_plus_credits',
        label: 'Áp dụng giá lai: phí nền theo nhóm + gói credit AI',
        description: 'Bảo vệ ARPU và thu hút thêm khách hàng nhỏ dùng thử.',
        impactHint: '+$16K Chi phí quý, +3% ARPU, +4% Người dùng, -3 Tinh thần',
        effect: { burnDelta: 16_000, arpuMultiplier: 1.03, usersMultiplier: 1.04, moraleDelta: -3 },
      },
      {
        id: 'pure_usage_payg',
        label: 'Chuyển hoàn toàn sang trả theo lượt dùng (Pay-as-you-go)',
        description: 'Tăng mạnh số lượng đăng ký mới nhưng doanh thu biến động khó lường.',
        impactHint: '+6% Người dùng, -5% ARPU, +$10K Chi phí quý',
        effect: { usersMultiplier: 1.06, arpuMultiplier: 0.95, burnDelta: 10_000 },
      },
      {
        id: 'lock_annual_seat_discount',
        label: 'Giữ giá theo ghế, tặng chiết khấu 15% cho hợp đồng năm',
        description: 'Thu tiền mặt trả trước ổn định nhưng giảm nhẹ biên doanh thu quý.',
        impactHint: '+$14K Tiền mặt, -6% Doanh thu quý, +2 Tinh thần',
        effect: { cashDelta: 14_000, revenueMultiplier: 0.94, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'saas_product_hunt_launch',
    title: 'Ra mắt phiên bản 2.0 trên Product Hunt',
    category: 'Thị trường',
    industryFilter: ['saas_ai'],
    description:
      'Phiên bản mới với giao diện AI agent đã sẵn sàng để giới thiệu rộng rãi tới cộng đồng công nghệ toàn cầu.',
    choices: [
      {
        id: 'coordinated_launch_blitz',
        label: 'Đầu tư video demo, tài trợ cộng đồng & trực chiến 24h',
        description: 'Kéo lượng lớn người dùng mới và tăng định giá nhưng đội ngũ kiệt sức.',
        impactHint: '+$14K Chi phí quý, +6% Người dùng, -5 Tinh thần',
        effect: { burnDelta: 14_000, usersMultiplier: 1.06, moraleDelta: -5 },
      },
      {
        id: 'lean_organic_launch',
        label: 'Đăng bài tự nhiên và tập trung chăm sóc người dùng thử',
        description: 'Không tốn chi phí lớn, tăng trưởng vừa phải và giữ tinh thần tốt.',
        impactHint: '+$16K Chi phí quý, +3% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 16_000, usersMultiplier: 1.03, moraleDelta: -2 },
      },
      {
        id: 'invite_only_pro_early_access',
        label: 'Chỉ mở truy cập sớm cho khách trả phí gói Pro',
        description: 'Tăng ARPU và thu tiền mặt nhẹ thay vì mở rộng ồ ạt.',
        impactHint: '+$5K Tiền mặt, +3% ARPU, -2 Tinh thần',
        effect: { cashDelta: 5_000, arpuMultiplier: 1.03, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'saas_rival_bundling_suite',
    title: 'Đối thủ tặng miễn phí tính năng lõi trong gói Suite',
    category: 'Đối thủ',
    industryFilter: ['saas_ai'],
    description:
      'Một ông lớn phần mềm văn phòng tích hợp tính năng tương tự của bạn miễn phí vào gói thuê bao có sẵn.',
    choices: [
      {
        id: 'deep_vertical_workflows',
        label: 'Đào sâu quy trình chuyên ngành mà gói đại trà không làm được',
        description: 'Tốn chi phí R&D nhưng tăng mạnh chất lượng và khả năng giữ chân khách.',
        impactHint: '+$18K Chi phí quý, +2% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 18_000, usersMultiplier: 1.02, moraleDelta: -2 },
      },
      {
        id: 'migration_tool_against_rival',
        label: 'Ra mắt công cụ chuyển dữ liệu 1 chạm hút khách bất mãn từ đối thủ',
        description: 'Kìm hãm đà tăng đối thủ dẫn đầu và kéo người dùng mới.',
        impactHint: '+$10K Chi phí quý, +6% Người dùng, -5% DT đối thủ đầu',
        effect: {
          burnDelta: 10_000,
          usersMultiplier: 1.06,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.95,
            reactionLabel: 'Bị hút khách nhờ công cụ chuyển đổi dữ liệu',
          },
        },
      },
      {
        id: 'trim_burn_focus_loyal_base',
        label: 'Cắt giảm chi phí mở rộng, chăm sóc chặt tệp khách trung thành',
        description: 'Giảm burn nền và bảo vệ tinh thần nhưng tăng trưởng chậm lại.',
        impactHint: '-$4K Burn nền, -7% Người dùng, +2 Tinh thần',
        effect: { baseBurnDelta: -4_000, usersMultiplier: 0.93, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'saas_marketplace_app_store',
    title: 'Chợ ứng dụng CRM lớn mời làm đối tác nổi bật',
    category: 'Thị trường',
    industryFilter: ['saas_ai'],
    description:
      'Nền tảng CRM hàng đầu đề xuất đưa plugin của bạn lên vị trí nổi bật trong 1 quý với điều kiện chia hoa hồng.',
    choices: [
      {
        id: 'featured_revshare_listing',
        label: 'Chấp nhận chia 20% doanh thu qua chợ để đổi lượng cài đặt',
        description: 'Mở rộng nhanh người dùng mới nhưng biên doanh thu giảm nhẹ.',
        impactHint: '+6% Người dùng, -6% ARPU, +$12K Chi phí quý',
        effect: { usersMultiplier: 1.06, arpuMultiplier: 0.94, burnDelta: 12_000 },
      },
      {
        id: 'co_marketing_webinar',
        label: 'Chỉ phối hợp hội thảo đồng thương hiệu không chia doanh thu',
        description: 'Chi phí vừa phải, thu hút tệp khách B2B chất lượng cao.',
        impactHint: '+$14K Chi phí quý, +4% Người dùng, +2% ARPU',
        effect: { burnDelta: 14_000, usersMultiplier: 1.04, arpuMultiplier: 1.02 },
      },
      {
        id: 'build_standalone_api_first',
        label: 'Giữ kết nối API mở, không phụ thuộc kênh phân phối đơn lẻ',
        description: 'Tăng chất lượng tích hợp nội bộ và giữ vững biên lợi nhuận.',
        impactHint: '+4 Chất lượng SP, +2 Tinh thần, -2% Người dùng',
        effect: { productDelta: 4, moraleDelta: 2, usersMultiplier: 0.98 },
      },
    ],
  },
  {
    id: 'saas_data_residency_demand',
    title: 'Khách hàng yêu cầu lưu trữ dữ liệu nội địa',
    category: 'Khách hàng',
    industryFilter: ['saas_ai'],
    description:
      'Nhiều doanh nghiệp tài chính và công lập chỉ gia hạn nếu dữ liệu AI được xử lý tại cụm máy chủ trong nước.',
    choices: [
      {
        id: 'deploy_local_region_cluster',
        label: 'Dựng thêm cụm máy chủ nội địa & cam kết không gửi dữ liệu ra ngoài',
        description: 'Tăng chi phí nền nhưng mở khóa nhóm khách hàng trả phí cao.',
        impactHint: '+$14K Chi phí quý, +3% ARPU, +2% Người dùng',
        effect: { burnDelta: 14_000, arpuMultiplier: 1.03, usersMultiplier: 1.02 },
      },
      {
        id: 'pii_redaction_proxy',
        label: 'Xây bộ lọc ẩn danh dữ liệu nhạy cảm trước khi gọi mô hình',
        description: 'Chi phí một lần vừa phải, nâng cao chất lượng bảo mật sản phẩm.',
        impactHint: '+$10K Chi phí quý, +5 Chất lượng SP, -2 Tinh thần',
        effect: { burnDelta: 10_000, productDelta: 5, moraleDelta: -2 },
      },
      {
        id: 'focus_private_smb_only',
        label: 'Tạm bỏ qua khối công lập, tập trung doanh nghiệp tư nhân',
        description: 'Không tốn chi phí hạ tầng mới nhưng giảm nhẹ doanh thu kỳ vọng.',
        impactHint: '-5% Doanh thu quý, +3 Tinh thần',
        effect: { revenueMultiplier: 0.95, moraleDelta: 3 },
      },
    ],
  },
  {
    id: 'saas_onboarding_dropoff',
    title: 'Tỷ lệ rời bỏ ở bước thiết lập ban đầu tăng cao',
    category: 'Khách hàng',
    industryFilter: ['saas_ai'],
    description:
      'Dữ liệu sản phẩm cho thấy 60% người dùng đăng ký mới không hoàn thành cấu hình workflow đầu tiên.',
    choices: [
      {
        id: 'ai_guided_setup_wizard',
        label: 'Xây trình hướng dẫn tạo workflow tự động bằng AI',
        description: 'Tốn chi phí phát triển nhưng cải thiện mạnh chất lượng và tỷ lệ giữ chân.',
        impactHint: '+$14K Chi phí quý, +4 Chất lượng SP, +4% Người dùng',
        effect: { burnDelta: 14_000, productDelta: 4, usersMultiplier: 1.04 },
      },
      {
        id: 'white_glove_onboarding_calls',
        label: 'Giao đội CS trực tiếp gọi hướng dẫn 1-1 cho từng khách mới',
        description: 'Cải thiện chuyển đổi trả phí nhưng đội ngũ chịu áp lực lớn.',
        impactHint: '+5% ARPU, +3% Người dùng, -6 Tinh thần',
        effect: { arpuMultiplier: 1.05, usersMultiplier: 1.03, moraleDelta: -6 },
      },
      {
        id: 'publish_template_library',
        label: 'Tung thư viện 50 mẫu workflow dựng sẵn theo ngành',
        description: 'Giải pháp gọn nhẹ giúp tăng trải nghiệm với chi phí thấp.',
        impactHint: '+$5K Chi phí quý, +2 Chất lượng SP, -3 Tinh thần',
        effect: { burnDelta: 5_000, productDelta: 2, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'saas_context_window_refactor',
    title: 'Kiến trúc RAG cũ chậm khi dữ liệu khách hàng phình to',
    category: 'Nội bộ',
    industryFilter: ['saas_ai'],
    description:
      'Độ trễ tìm kiếm ngữ nghĩa tăng gấp 3 lần với các tài khoản có trên 100.000 tài liệu.',
    choices: [
      {
        id: 'rewrite_hybrid_vector_index',
        label: 'Tái cấu trúc hệ thống chỉ mục vector & bộ nhớ đệm',
        description: 'Giảm nợ kỹ thuật và tăng chất lượng sản phẩm nhưng tốn công sức kỹ thuật.',
        impactHint: '+$20K Chi phí quý, -10 Nợ kỹ thuật, -5 Tinh thần',
        effect: { burnDelta: 20_000, techDebtDelta: -10, moraleDelta: -5 },
      },
      {
        id: 'cap_indexed_docs_per_tier',
        label: 'Giới hạn dung lượng tài liệu theo gói & bán thêm gói mở rộng',
        description: 'Tăng ARPU nhẹ nhưng một số khách hàng lớn không hài lòng.',
        impactHint: '-6% Người dùng, -2 Tinh thần, +4 Nợ kỹ thuật',
        effect: { usersMultiplier: 0.94, moraleDelta: -2, techDebtDelta: 4 },
      },
      {
        id: 'scale_managed_vector_db',
        label: 'Nâng cấp lên gói Vector DB quản lý hiệu năng cao',
        description: 'Giải quyết nhanh độ trễ mà không làm kiệt sức đội dev, đổi lại tăng burn nền.',
        impactHint: '+$8K Burn nền, -3 Tinh thần',
        effect: { baseBurnDelta: 8_000, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'saas_ai_agent_benchmark_war',
    title: 'Đối thủ công bố bảng xếp hạng AI vượt trội',
    category: 'Đối thủ',
    industryFilter: ['saas_ai'],
    description:
      'Đối thủ tung báo cáo benchmark tuyên bố mô hình của họ nhanh gấp đôi và rẻ hơn 30% so với thị trường.',
    choices: [
      {
        id: 'publish_real_world_case_studies',
        label: 'Công bố số liệu ROI thực tế từ 10 khách hàng doanh nghiệp',
        description: 'Tốn chi phí truyền thông vừa phải nhưng giữ vững niềm tin và ARPU.',
        impactHint: '+$8K Chi phí quý, +4% ARPU, -5% DT đối thủ đầu',
        effect: {
          burnDelta: 8_000,
          arpuMultiplier: 1.04,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.95,
            reactionLabel: 'Bị phản biện bằng số liệu ROI thực tế',
          },
        },
      },
      {
        id: 'latency_optimization_sprint',
        label: 'Dồn toàn lực tối ưu tốc độ phản hồi xuống dưới 1 giây',
        description: 'Cải thiện chất lượng sản phẩm rõ rệt nhưng đội kỹ thuật phải tăng ca.',
        impactHint: '+$10K Chi phí quý, +6 Chất lượng SP, -6 Tinh thần',
        effect: { burnDelta: 10_000, productDelta: 6, moraleDelta: -6 },
      },
      {
        id: 'ignore_benchmark_ship_roadmap',
        label: 'Không chạy theo benchmark, giữ đúng lộ trình tính năng quý',
        description: 'Bảo toàn tinh thần đội ngũ, chấp nhận mất nhẹ lượng người dùng mới.',
        impactHint: '+4 Tinh thần, +2 Chất lượng SP, -4% Người dùng',
        effect: { moraleDelta: 4, productDelta: 2, usersMultiplier: 0.96 },
      },
    ],
  },
  {
    id: 'saas_founder_dev_burnout',
    title: 'Đội ngũ kỹ sư kiệt sức sau chuỗi phát hành liên tục',
    category: 'Nội bộ',
    industryFilter: ['saas_ai'],
    description:
      'Ba bản cập nhật lớn liên tiếp khiến tỷ lệ nghỉ phép ốm và phàn nàn về nợ kỹ thuật tăng vọt.',
    choices: [
      {
        id: 'cooldown_cleanup_week',
        label: 'Mở tuần lễ nghỉ phục hồi & dọn dẹp mã nguồn (Cooldown)',
        description: 'Cải thiện mạnh tinh thần và giảm nợ kỹ thuật nhưng tiến độ thương mại chậm nhẹ.',
        impactHint: '+8 Tinh thần, -8 Nợ kỹ thuật, -7% Doanh thu quý',
        effect: { moraleDelta: 8, techDebtDelta: -8, revenueMultiplier: 0.93 },
      },
      {
        id: 'hire_senior_platform_eng',
        label: 'Tuyển thêm 1 kỹ sư nền tảng cao cấp để san sẻ gánh nặng',
        description: 'Tăng chi phí nền hàng quý nhưng giúp đội ngũ ổn định dài hạn.',
        impactHint: '+$7K Burn nền, +4 Tinh thần, +1 Chất lượng SP',
        effect: { baseBurnDelta: 7_000, moraleDelta: 4, productDelta: 1 },
      },
      {
        id: 'spot_bonus_push_through',
        label: 'Thưởng nóng tiền mặt để giữ nhịp phát hành đúng hạn',
        description: 'Giữ tốc độ sản phẩm và doanh thu nhưng tốn tiền mặt ngay.',
        impactHint: '-$14K Tiền mặt, +2 Tinh thần, +2 Chất lượng SP',
        effect: { cashDelta: -14_000, moraleDelta: 2, productDelta: 2 },
      },
    ],
  },
  {
    id: 'saas_annual_renewal_cliff',
    title: 'Đợt gia hạn hợp đồng năm của nhóm khách đầu tiên',
    category: 'Khách hàng',
    industryFilter: ['saas_ai'],
    description:
      '40 khách hàng doanh nghiệp ký từ năm ngoái bước vào tháng thương lượng gia hạn hợp đồng.',
    choices: [
      {
        id: 'multi_year_lockin_incentive',
        label: 'Ưu đãi khóa giá 2 năm kèm gói đào tạo nội bộ miễn phí',
        description: 'Thu tiền mặt trả trước lớn và ổn định tệp khách nhưng tốn công hỗ trợ.',
        impactHint: '+$12K Tiền mặt, +3% Người dùng, -4 Tinh thần',
        effect: { cashDelta: 12_000, usersMultiplier: 1.03, moraleDelta: -4 },
      },
      {
        id: 'upsell_ai_analytics_addon',
        label: 'Chào bán thêm gói phân tích AI nâng cao khi gia hạn',
        description: 'Tăng ARPU rõ rệt dù một vài khách nhỏ chọn rời bỏ.',
        impactHint: '+$14K Chi phí quý, +4% ARPU, -4% Người dùng',
        effect: { burnDelta: 14_000, arpuMultiplier: 1.04, usersMultiplier: 0.96 },
      },
      {
        id: 'proactive_qbr_health_check',
        label: 'Tổ chức đánh giá hiệu quả sử dụng (QBR) cho từng tài khoản',
        description: 'Tốn chi phí chăm sóc vừa phải để giữ tỷ lệ gia hạn cao.',
        impactHint: '+$8K Chi phí quý, +3% ARPU, +3 Tinh thần',
        effect: { burnDelta: 8_000, arpuMultiplier: 1.03, moraleDelta: 3 },
      },
    ],
  },
  {
    id: 'saas_prompt_injection_report',
    title: 'Nhà nghiên cứu báo cáo lỗ hổng Prompt Injection',
    category: 'Nội bộ',
    industryFilter: ['saas_ai'],
    description:
      'Một chuyên gia bảo mật độc lập gửi báo cáo về khả năng trích xuất chỉ thị hệ thống qua prompt đặc biệt.',
    choices: [
      {
        id: 'pay_bounty_and_patch',
        label: 'Trả thưởng Bug Bounty & vá triệt để trong 48 giờ',
        description: 'Chi tiền mặt và công sức vá lỗi nhưng nâng uy tín và chất lượng bảo mật.',
        impactHint: '-$14K Tiền mặt, +3 Chất lượng SP, -6 Nợ kỹ thuật',
        effect: { cashDelta: -14_000, productDelta: 3, techDebtDelta: -6 },
      },
      {
        id: 'silent_hotfix_filter',
        label: 'Âm thầm thêm bộ lọc từ khóa đầu vào tạm thời',
        description: 'Không tốn chi phí nhưng để lại nợ kỹ thuật và giảm nhẹ tinh thần dev.',
        impactHint: '+5 Nợ kỹ thuật, -3 Tinh thần, -2 Chất lượng SP',
        effect: { techDebtDelta: 5, moraleDelta: -3, productDelta: -2 },
      },
      {
        id: 'external_red_team_audit',
        label: 'Thuê đội Red Team kiểm thử toàn diện hệ thống AI',
        description: 'Tốn chi phí quý nhưng tăng điểm định giá và niềm tin doanh nghiệp.',
        impactHint: '+$18K Chi phí quý, +3 Chất lượng SP, -2 Tinh thần',
        effect: { burnDelta: 18_000, productDelta: 3, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'saas_vertical_ai_template_boom',
    title: 'Nhu cầu AI chuyên biệt cho ngành Luật & Kế toán tăng vọt',
    category: 'Thị trường',
    industryFilter: ['saas_ai'],
    description:
      'Các văn phòng dịch vụ chuyên nghiệp tìm kiếm công cụ AI đọc hiểu hợp đồng và chứng từ tự động.',
    choices: [
      {
        id: 'launch_vertical_pack',
        label: 'Đóng gói bộ giải pháp chuyên ngành với giá cao hơn',
        description: 'Tốn chi phí phát triển vừa phải nhưng nâng ARPU và thu hút khách mới.',
        impactHint: '+$14K Chi phí quý, +5% ARPU, +3% Người dùng',
        effect: { burnDelta: 14_000, arpuMultiplier: 1.05, usersMultiplier: 1.03 },
      },
      {
        id: 'partner_accounting_association',
        label: 'Ký hợp tác phân phối qua hiệp hội nghề nghiệp',
        description: 'Mở rộng nhanh tệp người dùng với chi phí marketing hợp lý.',
        impactHint: '+$16K Chi phí quý, +5% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 16_000, usersMultiplier: 1.05, moraleDelta: -2 },
      },
      {
        id: 'keep_horizontal_focus',
        label: 'Giữ sản phẩm đa ngành để tránh phân mảnh mã nguồn',
        description: 'Bảo toàn chất lượng lõi và giảm nợ kỹ thuật thay vì chạy theo ngách.',
        impactHint: '+3 Chất lượng SP, -5 Nợ kỹ thuật, -3% Người dùng',
        effect: { productDelta: 3, techDebtDelta: -5, usersMultiplier: 0.97 },
      },
    ],
  },
  {
    id: 'saas_rival_freeload_scraper',
    title: 'Đối thủ sao chép tính năng & cào dữ liệu công khai',
    category: 'Đối thủ',
    industryFilter: ['saas_ai'],
    description:
      'Phát hiện lưu lượng bot từ đối thủ liên tục gọi thử API để sao chép luồng xử lý và mẫu prompt.',
    choices: [
      {
        id: 'rate_limit_and_legal_notice',
        label: 'Siết giới hạn API & gửi cảnh báo pháp lý công khai',
        description: 'Bảo vệ tài sản trí tuệ và làm chậm đà ra tính năng của đối thủ.',
        impactHint: '+$6K Chi phí quý, -6% DT đối thủ đầu, +2 Tinh thần',
        effect: {
          burnDelta: 6_000,
          moraleDelta: 2,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.94,
            reactionLabel: 'Bị chặn truy cập API và cảnh báo bản quyền',
          },
        },
      },
      {
        id: 'accelerate_moat_features',
        label: 'Tăng tốc phát triển tính năng dựa trên dữ liệu riêng của khách',
        description: 'Tạo lợi thế khác biệt khó sao chép nhưng tốn chi phí kỹ thuật.',
        impactHint: '+$12K Chi phí quý, +6 Chất lượng SP, -4 Tinh thần',
        effect: { burnDelta: 12_000, productDelta: 6, moraleDelta: -4 },
      },
      {
        id: 'honeypot_and_watermarks',
        label: 'Gắn watermark nhận diện & tối ưu chi phí hạ tầng chống bot',
        description: 'Giảm nhẹ chi phí nền mà không làm xáo trộn lộ trình sản phẩm.',
        impactHint: '-$3K Burn nền, +3 Chất lượng SP',
        effect: { baseBurnDelta: -3_000, productDelta: 3 },
      },
    ],
  },

  // ==========================================
  // Commerce (18)
  // ==========================================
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
  {
    id: 'commerce_marketplace_fee_hike',
    title: 'Sàn TMĐT lớn tăng phí hoa hồng thêm 4%',
    category: 'Thị trường',
    industryFilter: ['commerce'],
    description:
      'Các sàn thương mại điện tử đồng loạt điều chỉnh tăng phí nền tảng và phí thanh toán với nhà bán.',
    choices: [
      {
        id: 'push_direct_d2c_site',
        label: 'Đẩy mạnh chuyển hướng khách quen về website D2C riêng',
        description: 'Tốn chi phí marketing chuyển đổi nhưng bảo vệ biên ARPU dài hạn.',
        impactHint: '+$14K Chi phí quý, +4% ARPU, -2% Người dùng',
        effect: { burnDelta: 14_000, arpuMultiplier: 1.04, usersMultiplier: 0.98 },
      },
      {
        id: 'raise_price_absorb_fee',
        label: 'Điều chỉnh giá bán nhẹ trên sàn để bù phí',
        description: 'Giữ nguyên doanh thu trên đơn nhưng lượng người mua mới giảm nhẹ.',
        impactHint: '+4% ARPU, -6% Người dùng',
        effect: { arpuMultiplier: 1.04, usersMultiplier: 0.94 },
      },
      {
        id: 'negotiate_mall_rebate',
        label: 'Cam kết doanh số để lấy gói hoàn phí đối tác Mall',
        description: 'Tăng lượng đơn hàng nhưng đội vận hành chịu áp lực doanh số.',
        impactHint: '+8% Người dùng, -5% Doanh thu quý, -4 Tinh thần',
        effect: { usersMultiplier: 1.08, revenueMultiplier: 0.95, moraleDelta: -4 },
      },
    ],
  },
  {
    id: 'commerce_supplier_stockout',
    title: 'Nhà cung cấp chính trễ lô hàng bán chạy nhất',
    category: 'Nội bộ',
    industryFilter: ['commerce'],
    description:
      'Xưởng sản xuất gặp sự cố nguyên liệu khiến dòng sản phẩm chủ lực có nguy cơ đứt hàng 3 tuần.',
    choices: [
      {
        id: 'air_freight_backup_supplier',
        label: 'Đặt gấp nhà cung cấp dự phòng & vận chuyển đường hàng không',
        description: 'Tốn chi phí quý cao để giữ trọn đơn hàng và uy tín thương hiệu.',
        impactHint: '+$22K Chi phí quý, -3 Tinh thần',
        effect: { burnDelta: 22_000, moraleDelta: -3 },
      },
      {
        id: 'preorder_waitlist_bonus',
        label: 'Mở đặt trước (Pre-order) tặng kèm quà nhỏ',
        description: 'Thu tiền mặt sớm nhưng một phần khách hàng hủy đơn vì chờ lâu.',
        impactHint: '+$5K Tiền mặt, -8% Người dùng, -4 Tinh thần',
        effect: { cashDelta: 5_000, usersMultiplier: 0.92, moraleDelta: -4 },
      },
      {
        id: 'pivot_promo_secondary_sku',
        label: 'Đẩy mạnh bán xả tồn kho các dòng sản phẩm phụ',
        description: 'Thu hồi tiền mặt từ hàng tồn nhưng giá trị đơn trung bình giảm nhẹ.',
        impactHint: '+$6K Tiền mặt, -6% ARPU, -3 Chất lượng SP',
        effect: { cashDelta: 6_000, arpuMultiplier: 0.94, productDelta: -3 },
      },
    ],
  },
  {
    id: 'commerce_counterfeit_knockoffs',
    title: 'Hàng nhái thương hiệu tràn lan giá rẻ',
    category: 'Đối thủ',
    industryFilter: ['commerce'],
    description:
      'Nhiều gian hàng rao bán sản phẩm nhái mẫu mã của bạn với giá chỉ bằng một nửa kèm đánh giá ảo.',
    choices: [
      {
        id: 'ip_takedown_and_nfc_tags',
        label: 'Gửi khiếu nại bản quyền & gắn tem chống giả NFC',
        description: 'Tốn chi phí bảo vệ thương hiệu nhưng nâng uy tín và kìm đối thủ.',
        impactHint: '+$22K Chi phí quý, -4 Tinh thần',
        effect: { burnDelta: 22_000, moraleDelta: -4 },
      },
      {
        id: 'launch_value_lite_line',
        label: 'Ra mắt dòng sản phẩm phổ thông giá cạnh tranh',
        description: 'Hút lại nhóm khách nhạy giá nhưng giảm nhẹ ARPU chung.',
        impactHint: '+$16K Chi phí quý, +4% Người dùng, -5% ARPU',
        effect: { usersMultiplier: 1.04, arpuMultiplier: 0.95, burnDelta: 16_000 },
      },
      {
        id: 'community_authenticity_edu',
        label: 'Chạy chiến dịch hướng dẫn khách phân biệt hàng chính hãng',
        description: 'Tăng gắn kết cộng đồng với chi phí thấp.',
        impactHint: '+$5K Chi phí quý, +3 Tinh thần, +3% ARPU',
        effect: { burnDelta: 5_000, moraleDelta: 3, arpuMultiplier: 1.03 },
      },
    ],
  },
  {
    id: 'commerce_loyalty_membership',
    title: 'Ra mắt chương trình Thành viên Thân thiết',
    category: 'Khách hàng',
    industryFilter: ['commerce'],
    description:
      'Tỷ lệ khách quay lại mua lần 2 đạt 28%, mở cơ hội xây dựng câu lạc bộ thành viên trả phí.',
    choices: [
      {
        id: 'paid_vip_freeship_pass',
        label: 'Mở thẻ VIP năm miễn phí vận chuyển & ưu đãi sinh nhật',
        description: 'Thu tiền mặt ngay và tăng tần suất mua nhưng tốn chi phí giao vận.',
        impactHint: '+$12K Tiền mặt, +3% ARPU, +$12K Chi phí quý',
        effect: { cashDelta: 12_000, arpuMultiplier: 1.03, burnDelta: 12_000 },
      },
      {
        id: 'points_cashback_ecosystem',
        label: 'Tích điểm đổi quà tự động cho mọi đơn hàng',
        description: 'Giữ chân người dùng tốt hơn nhưng biên doanh thu giảm nhẹ.',
        impactHint: '+$16K Chi phí quý, +3% Người dùng, -5% Doanh thu quý',
        effect: { usersMultiplier: 1.03, revenueMultiplier: 0.95, burnDelta: 16_000 },
      },
      {
        id: 'referral_member_get_member',
        label: 'Tặng voucher đôi khi thành viên giới thiệu bạn mới',
        description: 'Tăng trưởng tự nhiên với chi phí vừa phải.',
        impactHint: '+$14K Chi phí quý, +5% Người dùng',
        effect: { burnDelta: 14_000, usersMultiplier: 1.05 },
      },
    ],
  },
  {
    id: 'commerce_warehouse_automation',
    title: 'Kho hàng quá tải sai sót nhặt đơn',
    category: 'Nội bộ',
    industryFilter: ['commerce'],
    description:
      'Số đơn tăng khiến nhân viên kho nhặt nhầm sản phẩm, tỷ lệ khiếu nại đóng gói tăng lên 6%.',
    choices: [
      {
        id: 'deploy_wms_barcode_scanners',
        label: 'Đầu tư phần mềm quản lý kho WMS & máy quét mã vạch',
        description: 'Tốn chi phí đầu tư quý này nhưng nâng chất lượng và giảm lỗi dài hạn.',
        impactHint: '+$22K Chi phí quý, -4 Tinh thần, -6 Nợ kỹ thuật',
        effect: { burnDelta: 22_000, moraleDelta: -4, techDebtDelta: -6 },
      },
      {
        id: 'hire_seasonal_packers',
        label: 'Thuê thêm nhân công đóng gói thời vụ',
        description: 'Xử lý nhanh tồn đọng nhưng tăng chi phí và mất công quản lý.',
        impactHint: '+$12K Chi phí quý, -4 Tinh thần',
        effect: { burnDelta: 12_000, moraleDelta: -4 },
      },
      {
        id: 'outsource_fulfillment_3pl',
        label: 'Chuyển toàn bộ tồn kho sang đơn vị fulfillment chuyên nghiệp',
        description: 'Giải phóng áp lực đội ngũ nhưng tăng nhẹ chi phí vận hành cố định.',
        impactHint: '+$6K Burn nền, +2 Chất lượng SP, +2 Tinh thần',
        effect: { baseBurnDelta: 6_000, productDelta: 2, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'commerce_rival_same_day_delivery',
    title: 'Đối thủ ra mắt gói Giao siêu tốc 2 giờ',
    category: 'Đối thủ',
    industryFilter: ['commerce'],
    description:
      'Đối thủ trực tiếp mở kho vệ tinh nội đô, cam kết giao hàng trong 2 giờ khiến khách hàng so sánh.',
    choices: [
      {
        id: 'micro_fulfillment_hubs',
        label: 'Thuê 3 điểm trung chuyển nội đô để giao nhanh tương đương',
        description: 'Giữ tốc độ tăng trưởng nhưng chi phí nền tăng thêm mỗi quý.',
        impactHint: '+$8K Burn nền, +4% Người dùng, +2 Chất lượng SP',
        effect: { baseBurnDelta: 8_000, usersMultiplier: 1.04, productDelta: 2 },
      },
      {
        id: 'curated_unboxing_experience',
        label: 'Cạnh tranh bằng trải nghiệm đóng gói cao cấp & bảo hành 1 đổi 1',
        description: 'Giữ biên lợi nhuận và nâng ARPU thay vì đua tốc độ giao nhận.',
        impactHint: '+$14K Chi phí quý, +2% ARPU, -2 Tinh thần',
        effect: { burnDelta: 14_000, arpuMultiplier: 1.02, moraleDelta: -2 },
      },
      {
        id: 'flash_free_ship_weekend',
        label: 'Tung miễn phí ship hỏa tốc cuối tuần để chặn đà đối thủ',
        description: 'Tốn chi phí trợ giá vận chuyển nhưng kìm doanh thu đối thủ dẫn đầu.',
        impactHint: '+$10K Chi phí quý, +4% Người dùng, -7% DT đối thủ đầu',
        effect: {
          burnDelta: 10_000,
          usersMultiplier: 1.04,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.93,
            reactionLabel: 'Bị cạnh tranh trực diện dịp cuối tuần',
          },
        },
      },
    ],
  },
  {
    id: 'commerce_ad_cac_inflation',
    title: 'Chi phí quảng cáo mạng xã hội tăng 35%',
    category: 'Thị trường',
    industryFilter: ['commerce'],
    description:
      'Thuật toán phân phối quảng cáo thay đổi khiến chi phí thu hút mỗi đơn hàng mới tăng mạnh.',
    choices: [
      {
        id: 'shift_to_seo_ugc_content',
        label: 'Cắt ads đắt đỏ, đầu tư nội dung review tự nhiên & SEO',
        description: 'Tiết kiệm chi phí nền nhưng tốc độ tăng khách mới chậm lại trong ngắn hạn.',
        impactHint: '-$4K Burn nền, -5% Người dùng, +3 Chất lượng SP',
        effect: { baseBurnDelta: -4_000, usersMultiplier: 0.95, productDelta: 3 },
      },
      {
        id: 'increase_aov_upsell',
        label: 'Giữ ngân sách ads, tối ưu giỏ hàng mua kèm để bù CAC',
        description: 'Tăng ARPU trên mỗi đơn hàng dù tốn thêm chút chi phí kỹ thuật.',
        impactHint: '+$10K Chi phí quý, +3% ARPU, -3 Tinh thần',
        effect: { burnDelta: 10_000, arpuMultiplier: 1.03, moraleDelta: -3 },
      },
      {
        id: 'double_budget_win_share',
        label: 'Chấp nhận chi đậm giữ lưu lượng trong khi đối thủ cắt ads',
        description: 'Kéo thêm người dùng mới nhưng đốt tiền mặt nhanh trong quý.',
        impactHint: '+$22K Chi phí quý, +3% Người dùng, -3 Tinh thần',
        effect: { burnDelta: 22_000, usersMultiplier: 1.03, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'commerce_private_label_launch',
    title: 'Cơ hội tự sản xuất dòng sản phẩm Nhãn riêng',
    category: 'Khách hàng',
    industryFilter: ['commerce'],
    description:
      'Dữ liệu bán hàng chỉ ra 3 nhóm sản phẩm có thể tự đặt gia công nhãn riêng với biên gộp cao hơn 20%.',
    choices: [
      {
        id: 'invest_private_label_oem',
        label: 'Đặt cọc xưởng gia công ra mắt 3 SKU nhãn riêng độc quyền',
        description: 'Chi tiền đầu tư ban đầu nhưng tăng mạnh ARPU và giá trị thương hiệu.',
        impactHint: '-$16K Tiền mặt, +4% ARPU, +0.1x Định giá',
        effect: { cashDelta: -16_000, arpuMultiplier: 1.04, valuationMultiplierDelta: 0.1 },
      },
      {
        id: 'small_batch_test_drop',
        label: 'Thử nghiệm 1 lô nhỏ bán giới hạn cho khách thân thiết',
        description: 'Kiểm chứng nhu cầu an toàn với chi phí thấp.',
        impactHint: '+$6K Chi phí quý, +4 Chất lượng SP, +3% ARPU',
        effect: { burnDelta: 6_000, productDelta: 4, arpuMultiplier: 1.03 },
      },
      {
        id: 'stay_curated_multi_brand',
        label: 'Giữ mô hình tuyển chọn đa thương hiệu để giảm rủi ro tồn kho',
        description: 'Bảo toàn dòng tiền và giữ tinh thần đội ngũ tập trung vận hành.',
        impactHint: '+4 Tinh thần, +4% Người dùng, -3% ARPU',
        effect: { moraleDelta: 4, usersMultiplier: 1.04, arpuMultiplier: 0.97 },
      },
    ],
  },
  {
    id: 'commerce_offline_popup_store',
    title: 'Trung tâm thương mại mời mở cửa hàng Pop-up',
    category: 'Thị trường',
    industryFilter: ['commerce'],
    description:
      'Một trung tâm thương mại lớn đề xuất giá thuê ưu đãi 3 tháng để mở gian hàng trải nghiệm thực tế.',
    choices: [
      {
        id: 'launch_experiential_popup',
        label: 'Mở Pop-up Store kết hợp quét mã đặt hàng online',
        description: 'Tăng nhận diện thương hiệu và kéo người dùng mới nhưng tốn chi phí thuê mặt bằng.',
        impactHint: '+$18K Chi phí quý, +3% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 18_000, usersMultiplier: 1.03, moraleDelta: -2 },
      },
      {
        id: 'weekend_booth_partnership',
        label: 'Chỉ thuê ki-ốt cuối tuần cùng nhãn hàng đối tác',
        description: 'Chia sẻ chi phí nhẹ nhàng và tăng nhẹ doanh thu.',
        impactHint: '+$6K Chi phí quý, +3% Người dùng, -2% ARPU',
        effect: { burnDelta: 6_000, usersMultiplier: 1.03, arpuMultiplier: 0.98 },
      },
      {
        id: 'skip_retail_focus_online',
        label: 'Từ chối mặt bằng vật lý, dồn tiền tối ưu app mua sắm',
        description: 'Tránh rủi ro chi phí cố định và nâng chất lượng công nghệ.',
        impactHint: '+4 Chất lượng SP, -2% Người dùng, +2 Tinh thần',
        effect: { productDelta: 4, usersMultiplier: 0.98, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'commerce_inventory_cash_crunch',
    title: 'Tồn kho hàng mùa cũ đọng vốn lưu động',
    category: 'Nội bộ',
    industryFilter: ['commerce'],
    description:
      '25% lượng hàng nhập từ quý trước tiêu thụ chậm, chiếm dụng diện tích kho và dòng tiền mặt.',
    choices: [
      {
        id: 'clearance_flash_bundle',
        label: 'Xả kho giảm giá 40% theo combo cuối tuần',
        description: 'Thu hồi nhanh tiền mặt nhưng giảm doanh thu quý và ARPU.',
        impactHint: '+$12K Tiền mặt, -8% Doanh thu quý, -4% ARPU',
        effect: { cashDelta: 12_000, revenueMultiplier: 0.92, arpuMultiplier: 0.96 },
      },
      {
        id: 'donate_and_gift_loyalty',
        label: 'Dùng hàng tồn làm quà tặng tri ân đơn hàng giá trị cao',
        description: 'Tăng thiện cảm khách hàng và giữ biên giá bán chính.',
        impactHint: '+4% ARPU, +4% Người dùng, +2 Tinh thần',
        effect: { arpuMultiplier: 1.04, usersMultiplier: 1.04, moraleDelta: 2 },
      },
      {
        id: 'liquidate_b2b_wholesaler',
        label: 'Bán sỉ toàn bộ lô hàng cho đại lý tỉnh',
        description: 'Thu gọn kho nhanh với tiền mặt vừa phải, không làm loãng thương hiệu online.',
        impactHint: '+$6K Tiền mặt, -5% Doanh thu quý',
        effect: { cashDelta: 6_000, revenueMultiplier: 0.95 },
      },
    ],
  },
  {
    id: 'commerce_payment_gateway_outage',
    title: 'Cổng thanh toán ví điện tử gián đoạn giờ vàng',
    category: 'Nội bộ',
    industryFilter: ['commerce'],
    description:
      'Đúng khung giờ khuyến mãi tối, cổng thanh toán chính bị lỗi khiến hàng trăm giỏ hàng không thể chốt đơn.',
    choices: [
      {
        id: 'build_multi_gateway_routing',
        label: 'Tích hợp cơ chế tự động chuyển cổng thanh toán dự phòng',
        description: 'Tốn chi phí kỹ thuật quý này nhưng tăng độ ổn định sản phẩm.',
        impactHint: '+$10K Chi phí quý, +5 Chất lượng SP, -6 Nợ kỹ thuật',
        effect: { burnDelta: 10_000, productDelta: 5, techDebtDelta: -6 },
      },
      {
        id: 'auto_send_recovery_links',
        label: 'Gửi tin nhắn nhắc hoàn tất đơn kèm mã giảm giá nhỏ',
        description: 'Vớt lại phần lớn đơn hàng nhưng đội CSKH phải trực xử lý xuyên đêm.',
        impactHint: '-4% Doanh thu quý, -5 Tinh thần, +2% Người dùng',
        effect: { revenueMultiplier: 0.96, moraleDelta: -5, usersMultiplier: 1.02 },
      },
      {
        id: 'fallback_cod_only_notice',
        label: 'Tạm chuyển mặc định sang COD cho đơn bị kẹt',
        description: 'Không mất đơn ngay nhưng tăng tỷ lệ hoàn đơn nhẹ.',
        impactHint: '-6% Doanh thu quý, -2 Chất lượng SP',
        effect: { revenueMultiplier: 0.94, productDelta: -2 },
      },
    ],
  },
  {
    id: 'commerce_rival_celebrity_endorsement',
    title: 'Đối thủ ký hợp đồng đại sứ với ngôi sao hạng A',
    category: 'Đối thủ',
    industryFilter: ['commerce'],
    description:
      'Đối thủ phủ sóng bảng quảng cáo toàn quốc cùng gương mặt đại diện nổi tiếng.',
    choices: [
      {
        id: 'community_user_story_campaign',
        label: 'Đáp trả bằng chiến dịch đánh giá thật từ 1.000 khách hàng',
        description: 'Chi phí hợp lý, tăng niềm tin và kìm đà bứt phá của đối thủ.',
        impactHint: '+$9K Chi phí quý, +6% Người dùng, -6% DT đối thủ đầu',
        effect: {
          burnDelta: 9_000,
          usersMultiplier: 1.06,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.94,
            reactionLabel: 'Bị so sánh độ chân thực bởi cộng đồng người mua',
          },
        },
      },
      {
        id: 'upgrade_customer_care_vip',
        label: 'Dồn ngân sách nâng cấp dịch vụ hậu mãi và bảo hành',
        description: 'Giữ chân khách hàng hiện tại và cải thiện chất lượng sản phẩm.',
        impactHint: '+$8K Chi phí quý, +5 Chất lượng SP, +3 Tinh thần',
        effect: { burnDelta: 8_000, productDelta: 5, moraleDelta: 3 },
      },
      {
        id: 'niche_podcast_creator_wave',
        label: 'Tài trợ loạt nhà sáng tạo nội dung chuyên môn sâu',
        description: 'Tiếp cận nhóm khách mua có chủ đích với ARPU cao.',
        impactHint: '+$16K Chi phí quý, +2% ARPU, -2 Tinh thần',
        effect: { burnDelta: 16_000, arpuMultiplier: 1.02, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'commerce_sustainability_packaging',
    title: 'Khách hàng trẻ phản ứng về rác thải nhựa đóng gói',
    category: 'Khách hàng',
    industryFilter: ['commerce'],
    description:
      'Nhiều bình luận trên mạng xã hội phàn nàn đơn hàng nhỏ nhưng dùng quá nhiều xốp nổ và băng keo.',
    choices: [
      {
        id: 'switch_eco_packaging',
        label: 'Chuyển toàn bộ sang hộp giấy tái chế & đệm tổ ong',
        description: 'Tăng nhẹ chi phí vận hành nhưng nâng cao hình ảnh và chất lượng.',
        impactHint: '+$4K Burn nền, +5 Chất lượng SP, +5% Người dùng',
        effect: { baseBurnDelta: 4_000, productDelta: 5, usersMultiplier: 1.05 },
      },
      {
        id: 'minimal_pack_opt_in',
        label: 'Cho phép khách chọn đóng gói tối giản để nhận điểm thưởng',
        description: 'Giảm chi phí vật tư nhẹ và làm hài lòng nhóm khách quan tâm môi trường.',
        impactHint: '+$5K Chi phí quý, +3% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 5_000, usersMultiplier: 1.03, moraleDelta: -2 },
      },
      {
        id: 'keep_plastic_protect_fragile',
        label: 'Giữ quy cách cũ để đảm bảo không vỡ hàng khi vận chuyển',
        description: 'Tránh tăng chi phí bao bì nhưng mất nhẹ thiện cảm nhóm khách trẻ.',
        impactHint: '-4% Người dùng, -2 Tinh thần',
        effect: { usersMultiplier: 0.96, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'commerce_cross_border_import_duty',
    title: 'Thay đổi thuế nhập khẩu & kiểm tra thông quan',
    category: 'Thị trường',
    industryFilter: ['commerce'],
    description:
      'Quy định hải quan mới với hàng thương mại điện tử xuyên biên giới kéo dài thời gian nhập hàng.',
    choices: [
      {
        id: 'localize_domestic_sourcing',
        label: 'Chuyển 40% nguồn hàng sang nhà sản xuất nội địa',
        description: 'Tốn chi phí tìm nguồn và kiểm định ban đầu nhưng ổn định dài hạn.',
        impactHint: '+$10K Chi phí quý, +4 Chất lượng SP, +3 Tinh thần',
        effect: { burnDelta: 10_000, productDelta: 4, moraleDelta: 3 },
      },
      {
        id: 'hire_customs_broker',
        label: 'Thuê đại lý khai báo hải quan chuyên trách để thông quan nhanh',
        description: 'Giữ nguyên nguồn hàng ngoại với chi phí nền tăng nhẹ.',
        impactHint: '+$5K Burn nền, +3% ARPU',
        effect: { baseBurnDelta: 5_000, arpuMultiplier: 1.03 },
      },
      {
        id: 'pass_duty_to_checkout',
        label: 'Cộng trực tiếp phụ phí thông quan vào giá thanh toán',
        description: 'Bảo toàn biên lợi nhuận nhưng làm giảm lượng đơn hàng mới.',
        impactHint: '-7% Người dùng, +4% ARPU',
        effect: { usersMultiplier: 0.93, arpuMultiplier: 1.04 },
      },
    ],
  },

  // ==========================================
  // EdTech / Health (18)
  // ==========================================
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
  {
    id: 'edhealth_ai_tutor_accuracy',
    title: 'Trợ lý AI gợi ý sai kiến thức / phác đồ cơ bản',
    category: 'Nội bộ',
    industryFilter: ['edtech_health'],
    description:
      'Đội chuyên môn phát hiện AI đưa ra giải thích thiếu chính xác ở một số câu hỏi chuyên sâu.',
    choices: [
      {
        id: 'expert_curated_knowledge_base',
        label: 'Thuê đội ngũ bác sĩ / giảng viên biên tập lại toàn bộ kho tri thức',
        description: 'Tốn chi phí nội dung nhưng nâng mạnh chất lượng và độ an toàn sản phẩm.',
        impactHint: '+$22K Chi phí quý, -4 Tinh thần, -4 Nợ kỹ thuật',
        effect: { burnDelta: 22_000, moraleDelta: -4, techDebtDelta: -4 },
      },
      {
        id: 'restrict_ai_to_verified_faq',
        label: 'Khóa AI chỉ trả lời theo bộ câu hỏi đã kiểm duyệt',
        description: 'An toàn ngay lập tức nhưng trải nghiệm kém linh hoạt hơn.',
        impactHint: '-5% Người dùng, +2 Chất lượng SP, +2 Tinh thần',
        effect: { usersMultiplier: 0.95, productDelta: 2, moraleDelta: 2 },
      },
      {
        id: 'escalate_low_confidence_to_human',
        label: 'Tự động chuyển câu hỏi phức tạp sang chuyên gia trực tuyến',
        description: 'Giữ chất lượng phục vụ nhưng đội ngũ chuyên môn chịu thêm tải.',
        impactHint: '+$6K Chi phí quý, +3 Chất lượng SP, -5 Tinh thần',
        effect: { burnDelta: 6_000, productDelta: 3, moraleDelta: -5 },
      },
    ],
  },
  {
    id: 'edhealth_insurance_corporate_wellness',
    title: 'Công ty bảo hiểm mời tích hợp gói Phúc lợi Doanh nghiệp',
    category: 'Thị trường',
    industryFilter: ['edtech_health'],
    description:
      'Một hãng bảo hiểm muốn đưa dịch vụ của bạn vào gói chăm sóc nhân viên cho 200 doanh nghiệp đối tác.',
    choices: [
      {
        id: 'integrate_insurance_claims_api',
        label: 'Xây cổng thanh toán & đối soát bảo hiểm tự động',
        description: 'Tốn chi phí tích hợp nhưng mở rộng tệp khách ổn định và tăng ARPU.',
        impactHint: '+$14K Chi phí quý, +6% Người dùng, +3% ARPU',
        effect: { burnDelta: 14_000, usersMultiplier: 1.06, arpuMultiplier: 1.03 },
      },
      {
        id: 'voucher_code_bundle',
        label: 'Cấp mã kích hoạt gói chuẩn theo lô cho hãng bảo hiểm',
        description: 'Thu tiền mặt nhanh gọn mà không phải sửa kiến trúc hệ thống.',
        impactHint: '+$12K Tiền mặt, +4% Người dùng, -2% ARPU',
        effect: { cashDelta: 12_000, usersMultiplier: 1.04, arpuMultiplier: 0.98 },
      },
      {
        id: 'pilot_executive_wellness_tier',
        label: 'Chỉ chào gói cao cấp dành riêng cho cấp quản lý',
        description: 'Ít người dùng mới nhưng biên giá trị mỗi hợp đồng rất cao.',
        impactHint: '+4% ARPU, -3% Người dùng, +1 Tinh thần',
        effect: { arpuMultiplier: 1.04, usersMultiplier: 0.97, moraleDelta: 1 },
      },
    ],
  },
  {
    id: 'edhealth_rival_free_content_dump',
    title: 'Đối thủ mở miễn phí toàn bộ khóa học / tài liệu nền tảng',
    category: 'Đối thủ',
    industryFilter: ['edtech_health'],
    description:
      'Đối thủ huy động vốn lớn xong liền tung chiến dịch miễn phí 100% nội dung cơ bản để gom người dùng.',
    choices: [
      {
        id: 'interactive_outcome_guarantee',
        label: 'Tập trung vào lộ trình cá nhân hóa & cam kết đầu ra có chứng chỉ',
        description: 'Khẳng định giá trị thực chất thay vì đua miễn phí.',
        impactHint: '+$16K Chi phí quý, +2% ARPU, -3 Tinh thần',
        effect: { burnDelta: 16_000, arpuMultiplier: 1.02, moraleDelta: -3 },
      },
      {
        id: 'free_diagnostic_assessment_hook',
        label: 'Mở miễn phí bài kiểm tra năng lực / sàng lọc đầu vào để hút user',
        description: 'Giữ dòng người dùng mới và kìm hãm đà hút khách của đối thủ.',
        impactHint: '+$16K Chi phí quý, +3% Người dùng, -3 Tinh thần',
        effect: { burnDelta: 16_000, usersMultiplier: 1.03, moraleDelta: -3 },
      },
      {
        id: 'focus_b2b_retention',
        label: 'Rút khỏi cuộc đua đại trà, dồn lực chăm sóc khách tổ chức',
        description: 'Giảm chi phí quảng cáo và giữ tinh thần đội ngũ ổn định.',
        impactHint: '-$3K Burn nền, -6% Người dùng, +2 Tinh thần',
        effect: { baseBurnDelta: -3_000, usersMultiplier: 0.94, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'edhealth_completion_rate_drop',
    title: 'Tỷ lệ hoàn thành lộ trình sau tháng đầu giảm mạnh',
    category: 'Khách hàng',
    industryFilter: ['edtech_health'],
    description:
      'Nhiều học viên và bệnh nhân bỏ dở thói quen sử dụng sau 3 tuần đầu, đe dọa tỷ lệ gia hạn.',
    choices: [
      {
        id: 'gamify_streaks_and_reminders',
        label: 'Xây cơ chế chuỗi ngày (Streak) & nhắc lịch thông minh',
        description: 'Cải thiện gắn kết sản phẩm nhưng tốn chi phí phát triển.',
        impactHint: '+$18K Chi phí quý, +1 Chất lượng SP, -3 Tinh thần',
        effect: { burnDelta: 18_000, productDelta: 1, moraleDelta: -3 },
      },
      {
        id: 'human_accountability_checkins',
        label: 'Bố trí điều phối viên nhắn tin đồng hành hằng tuần',
        description: 'Tăng giữ chân rõ rệt nhưng đội ngũ hỗ trợ chịu thêm áp lực.',
        impactHint: '+4% ARPU, -6 Tinh thần, +3% Người dùng',
        effect: { arpuMultiplier: 1.04, moraleDelta: -6, usersMultiplier: 1.03 },
      },
      {
        id: 'shorten_micro_sessions',
        label: 'Chia nhỏ bài học / bài tập xuống 5 phút mỗi ngày',
        description: 'Cải thiện trải nghiệm tự nhiên với chi phí thấp.',
        impactHint: '+$6K Chi phí quý, +2 Chất lượng SP, -2 Tinh thần',
        effect: { burnDelta: 6_000, productDelta: 2, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'edhealth_expert_supply_shortage',
    title: 'Thiếu hụt chuyên gia / bác sĩ cộng tác giờ cao điểm',
    category: 'Nội bộ',
    industryFilter: ['edtech_health'],
    description:
      'Lượng đặt lịch tư vấn buổi tối tăng cao khiến khách hàng phải chờ 4 ngày mới có suất hẹn.',
    choices: [
      {
        id: 'raise_expert_payout_split',
        label: 'Tăng tỷ lệ chia sẻ thù lao cho chuyên gia ca tối & cuối tuần',
        description: 'Giải quyết nhanh tắc nghẽn lịch hẹn nhưng giảm nhẹ biên doanh thu.',
        impactHint: '-6% Doanh thu quý, +7% Người dùng, +3 Tinh thần',
        effect: { revenueMultiplier: 0.94, usersMultiplier: 1.07, moraleDelta: 3 },
      },
      {
        id: 'hire_fulltime_core_specialists',
        label: 'Tuyển thêm 3 chuyên gia cơ hữu trực tuyến toàn thời gian',
        description: 'Đảm bảo chất lượng đồng đều nhưng tăng chi phí nền cố định.',
        impactHint: '+$8K Burn nền, +2 Chất lượng SP, -3 Tinh thần',
        effect: { baseBurnDelta: 8_000, productDelta: 2, moraleDelta: -3 },
      },
      {
        id: 'async_video_triage_queue',
        label: 'Triển khai hỏi đáp qua video ghi sẵn trước khi hẹn trực tiếp',
        description: 'Tăng hiệu suất phục vụ với chi phí kỹ thuật vừa phải.',
        impactHint: '+$8K Chi phí quý, +3 Chất lượng SP, -3 Tinh thần',
        effect: { burnDelta: 8_000, productDelta: 3, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'edhealth_parent_enterprise_buyer_gap',
    title: 'Người trả tiền và người dùng cuối khác nhau',
    category: 'Khách hàng',
    industryFilter: ['edtech_health'],
    description:
      'Phụ huynh / phòng nhân sự là người thanh toán nhưng không thấy rõ tiến độ của người học / nhân viên.',
    choices: [
      {
        id: 'build_parent_hr_progress_report',
        label: 'Xây bảng báo cáo tiến độ tự động gửi cho người chi trả',
        description: 'Tăng mạnh tỷ lệ gia hạn và ARPU gói gia đình / doanh nghiệp.',
        impactHint: '+$14K Chi phí quý, +4% ARPU, +3 Chất lượng SP',
        effect: { burnDelta: 14_000, arpuMultiplier: 1.04, productDelta: 3 },
      },
      {
        id: 'monthly_webinar_showcase',
        label: 'Tổ chức buổi tổng kết trực tuyến hằng tháng cho phụ huynh / HR',
        description: 'Gắn kết khách hàng tốt nhưng tốn công sức điều phối.',
        impactHint: '+$5K Chi phí quý, +4% Người dùng, -3 Tinh thần',
        effect: { burnDelta: 5_000, usersMultiplier: 1.04, moraleDelta: -3 },
      },
      {
        id: 'direct_learner_subscription',
        label: 'Chuyển hướng bán thẳng gói tự học cho người dùng cuối',
        description: 'Đơn giản hóa phễu bán hàng nhưng giá trị mỗi đơn thấp hơn.',
        impactHint: '+6% Người dùng, -5% ARPU, +2 Tinh thần',
        effect: { usersMultiplier: 1.06, arpuMultiplier: 0.95, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'edhealth_ministry_curriculum_shift',
    title: 'Thay đổi khung chương trình / quy chuẩn chuyên ngành',
    category: 'Thị trường',
    industryFilter: ['edtech_health'],
    description:
      'Cơ quan chuyên ngành ban hành bộ tiêu chuẩn mới, buộc các nền tảng cập nhật nội dung trước học kỳ tới.',
    choices: [
      {
        id: 'rapid_curriculum_overhaul',
        label: 'Huy động toàn bộ đội nội dung & kỹ thuật cập nhật sớm nhất',
        description: 'Chiếm lợi thế tiên phong thị trường nhưng đội ngũ mệt mỏi.',
        impactHint: '+$18K Chi phí quý, -4 Tinh thần, +2 Chất lượng SP',
        effect: { burnDelta: 18_000, moraleDelta: -4, productDelta: 2 },
      },
      {
        id: 'license_updated_publisher_pack',
        label: 'Mua bản quyền bộ nội dung chuẩn hóa từ nhà xuất bản đối tác',
        description: 'Ra mắt nhanh không kiệt sức đội ngũ, đổi lại tăng chi phí quý.',
        impactHint: '+$16K Chi phí quý, -3 Tinh thần, +2 Chất lượng SP',
        effect: { burnDelta: 16_000, moraleDelta: -3, productDelta: 2 },
      },
      {
        id: 'phased_update_core_only',
        label: 'Cập nhật dần các học phần trọng tâm trong 2 quý',
        description: 'Giữ chi phí ổn định nhưng mất nhẹ nhóm khách cần chứng nhận ngay.',
        impactHint: '-5% Người dùng, -2 Chất lượng SP, +2 Tinh thần',
        effect: { usersMultiplier: 0.95, productDelta: -2, moraleDelta: 2 },
      },
    ],
  },
  {
    id: 'edhealth_rival_clinic_chain_exclusive',
    title: 'Đối thủ ký độc quyền với chuỗi trường / phòng khám lớn',
    category: 'Đối thủ',
    industryFilter: ['edtech_health'],
    description:
      'Đối thủ vừa công bố hợp tác độc quyền cung cấp nền tảng cho một hệ thống 60 cơ sở lớn.',
    choices: [
      {
        id: 'coalition_independent_providers',
        label: 'Liên kết 100 cơ sở độc lập thành mạng lưới đối trọng',
        description: 'Mở rộng tệp khách và làm giảm sức ép từ thỏa thuận độc quyền của đối thủ.',
        impactHint: '+$16K Chi phí quý, +4% Người dùng, -5% DT đối thủ đầu',
        effect: {
          burnDelta: 16_000,
          usersMultiplier: 1.04,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.95,
            reactionLabel: 'Bị mạng lưới cơ sở độc lập cạnh tranh trực tiếp',
          },
        },
      },
      {
        id: 'direct_to_consumer_brand',
        label: 'Đẩy mạnh kênh trực tiếp đến người dùng cuối không qua cơ sở',
        description: 'Giữ quyền chủ động khách hàng và nâng chất lượng sản phẩm.',
        impactHint: '+$16K Chi phí quý, +2% Người dùng, -3 Tinh thần',
        effect: { burnDelta: 16_000, usersMultiplier: 1.02, moraleDelta: -3 },
      },
      {
        id: 'white_label_tier_for_chains',
        label: 'Mở gói White-Label giúp các chuỗi vừa tự gắn thương hiệu riêng',
        description: 'Tăng ARPU hợp đồng tổ chức với chi phí tùy biến vừa phải.',
        impactHint: '+$16K Chi phí quý, +3% ARPU, -3 Tinh thần',
        effect: { burnDelta: 16_000, arpuMultiplier: 1.03, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'edhealth_telehealth_video_lag',
    title: 'Chất lượng video học / khám trực tuyến giật lag giờ cao điểm',
    category: 'Nội bộ',
    industryFilter: ['edtech_health'],
    description:
      'Khung giờ 19h–21h ghi nhận nhiều phản hồi mất tiếng và rớt kết nối trong các buổi tư vấn trực tiếp.',
    choices: [
      {
        id: 'upgrade_webrtc_edge_nodes',
        label: 'Nâng cấp hạ tầng WebRTC đa vùng & thích ứng băng thông thấp',
        description: 'Tốn chi phí nền nhẹ nhưng nâng rõ rệt trải nghiệm và giảm nợ kỹ thuật.',
        impactHint: '+$8K Burn nền, -4 Tinh thần, -6 Nợ kỹ thuật',
        effect: { baseBurnDelta: 8_000, moraleDelta: -4, techDebtDelta: -6 },
      },
      {
        id: 'stagger_peak_hour_pricing',
        label: 'Giảm giá 15% cho lịch hẹn ngoài giờ cao điểm để giãn tải',
        description: 'Giảm nghẽn mạng tự nhiên nhưng giảm nhẹ ARPU trung bình.',
        impactHint: '-4% ARPU, +3% Người dùng, +2 Tinh thần',
        effect: { arpuMultiplier: 0.96, usersMultiplier: 1.03, moraleDelta: 2 },
      },
      {
        id: 'text_audio_fallback_mode',
        label: 'Thêm chế độ âm thanh & bảng trắng tiết kiệm băng thông',
        description: 'Giải pháp nhanh gọn với chi phí thấp.',
        impactHint: '+$5K Chi phí quý, +3 Chất lượng SP',
        effect: { burnDelta: 5_000, productDelta: 3 },
      },
    ],
  },
  {
    id: 'edhealth_ngo_grant_matching',
    title: 'Quỹ phát triển quốc tế tài trợ dự án cộng đồng',
    category: 'Thị trường',
    industryFilter: ['edtech_health'],
    description:
      'Một tổ chức phi chính phủ đề xuất đồng tài trợ triển khai nền tảng tới vùng sâu vùng xa.',
    choices: [
      {
        id: 'accept_grant_co_deploy',
        label: 'Nhận tài trợ & triển khai phiên bản nhẹ cho cộng đồng',
        description: 'Nhận tiền mặt hỗ trợ và tăng mạnh người dùng mới nhưng đội ngũ bận rộn.',
        impactHint: '+$16K Tiền mặt, +6% Người dùng, -4 Tinh thần',
        effect: { cashDelta: 16_000, usersMultiplier: 1.06, moraleDelta: -4 },
      },
      {
        id: 'donate_licenses_for_pr',
        label: 'Tài trợ tài khoản miễn phí có sẵn, không tùy biến thêm',
        description: 'Nâng uy tín xã hội và tinh thần đội ngũ với chi phí rất thấp.',
        impactHint: '+$4K Chi phí quý, +5 Tinh thần, +0.1x Định giá',
        effect: { burnDelta: 4_000, moraleDelta: 5, valuationMultiplierDelta: 0.1 },
      },
      {
        id: 'decline_stay_commercial',
        label: 'Từ chối dự án tài trợ để tập trung khách hàng thương mại',
        description: 'Giữ ARPU ổn định và không phân tán nguồn lực.',
        impactHint: '+4% ARPU, -6% Người dùng, -2 Tinh thần',
        effect: { arpuMultiplier: 1.04, usersMultiplier: 0.94, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'edhealth_rival_ad_claims_investigation',
    title: 'Đối thủ quảng cáo thổi phồng hiệu quả vượt mức',
    category: 'Đối thủ',
    industryFilter: ['edtech_health'],
    description:
      'Chiến dịch quảng cáo của đối thủ hứa hẹn kết quả thần tốc trong 7 ngày, gây áp lực kỳ vọng phi thực tế từ khách hàng.',
    choices: [
      {
        id: 'publish_peer_reviewed_outcomes',
        label: 'Công bố báo cáo hiệu quả thực chứng cùng chuyên gia độc lập',
        description: 'Tăng uy tín dài hạn và kìm chế chiêu trò truyền thông của đối thủ.',
        impactHint: '+$8K Chi phí quý, +4 Chất lượng SP, -6% DT đối thủ đầu',
        effect: {
          burnDelta: 8_000,
          productDelta: 4,
          rivalEffect: {
            target: 'leader',
            revenueMultiplier: 0.94,
            reactionLabel: 'Bị người dùng nghi ngờ quảng cáo quá đà',
          },
        },
      },
      {
        id: 'launch_trial_satisfaction_refund',
        label: 'Cam kết hoàn tiền 14 ngày nếu không thấy tiến bộ thực tế',
        description: 'Tăng chuyển đổi người dùng mới nhưng giảm nhẹ doanh thu thực thu.',
        impactHint: '+7% Người dùng, -5% Doanh thu quý, +2 Tinh thần',
        effect: { usersMultiplier: 1.07, revenueMultiplier: 0.95, moraleDelta: 2 },
      },
      {
        id: 'educate_via_doctor_teacher_reels',
        label: 'Để đội ngũ bác sĩ / giáo viên làm video giải đáp khoa học',
        description: 'Xây dựng niềm tin tự nhiên và tăng gắn kết nội bộ.',
        impactHint: '+$5K Chi phí quý, +4% Người dùng, +4 Tinh thần',
        effect: { burnDelta: 5_000, usersMultiplier: 1.04, moraleDelta: 4 },
      },
    ],
  },
  {
    id: 'edhealth_accessibility_localization',
    title: 'Yêu cầu hỗ trợ đa ngôn ngữ & người khuyết tật',
    category: 'Khách hàng',
    industryFilter: ['edtech_health'],
    description:
      'Nhiều trường quốc tế và bệnh viện lớn yêu cầu giao diện hỗ trợ đọc màn hình, phụ đề và song ngữ.',
    choices: [
      {
        id: 'full_wcag_bilingual_upgrade',
        label: 'Nâng cấp toàn diện chuẩn tiếp cận WCAG & nội dung song ngữ',
        description: 'Tốn chi phí phát triển nhưng mở khóa tệp khách cao cấp và nâng chất lượng.',
        impactHint: '+$18K Chi phí quý, +2% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 18_000, usersMultiplier: 1.02, moraleDelta: -2 },
      },
      {
        id: 'auto_subtitles_mvp',
        label: 'Tích hợp phụ đề AI tự động cho toàn bộ video bài giảng',
        description: 'Đáp ứng nhu cầu cơ bản nhanh với chi phí vừa phải.',
        impactHint: '+$6K Chi phí quý, +3 Chất lượng SP, +3% Người dùng',
        effect: { burnDelta: 6_000, productDelta: 3, usersMultiplier: 1.03 },
      },
      {
        id: 'defer_to_next_quarter',
        label: 'Hoãn nâng cấp sang quý sau để ưu tiên tính năng doanh thu',
        description: 'Tiết kiệm ngân sách quý này nhưng mất một số hợp đồng trường quốc tế.',
        impactHint: '-4% Người dùng, +3 Tinh thần',
        effect: { usersMultiplier: 0.96, moraleDelta: 3 },
      },
    ],
  },
  {
    id: 'edhealth_content_creator_burnout',
    title: 'Đội ngũ chuyên môn sản xuất nội dung bị quá tải',
    category: 'Nội bộ',
    industryFilter: ['edtech_health'],
    description:
      'Lịch quay bài giảng và cập nhật tài liệu dày đặc khiến nhóm biên tập viên chuyên môn có dấu hiệu kiệt sức.',
    choices: [
      {
        id: 'hire_instructional_designers',
        label: 'Thuê thêm chuyên viên thiết kế học liệu hỗ trợ quay dựng',
        description: 'Tăng nhẹ chi phí nền nhưng phục hồi tinh thần và nâng chất lượng nội dung.',
        impactHint: '+$5K Burn nền, +7 Tinh thần, +4 Chất lượng SP',
        effect: { baseBurnDelta: 5_000, moraleDelta: 7, productDelta: 4 },
      },
      {
        id: 'ai_drafting_workflow',
        label: 'Áp dụng công cụ AI hỗ trợ soạn đề cương và cắt ghép tự động',
        description: 'Tốn chi phí công cụ một lần, giảm áp lực sản xuất dài hạn.',
        impactHint: '+$8K Chi phí quý, +4 Tinh thần, +3 Chất lượng SP',
        effect: { burnDelta: 8_000, moraleDelta: 4, productDelta: 3 },
      },
      {
        id: 'slow_content_cadence',
        label: 'Giảm tần suất ra bài mới, tập trung làm sâu tài liệu cốt lõi',
        description: 'Bảo toàn tinh thần đội ngũ nhưng tăng trưởng người dùng mới chậm nhẹ.',
        impactHint: '+8 Tinh thần, -4% Người dùng',
        effect: { moraleDelta: 8, usersMultiplier: 0.96 },
      },
    ],
  },
  {
    id: 'edhealth_employer_stipend_wave',
    title: 'Xu hướng doanh nghiệp cấp ngân sách học tập & sức khỏe',
    category: 'Thị trường',
    industryFilter: ['edtech_health'],
    description:
      'Nhiều công ty công nghệ chuyển sang cấp gói ngân sách phúc lợi linh hoạt cho nhân viên tự chọn dịch vụ.',
    choices: [
      {
        id: 'corporate_stipend_checkout',
        label: 'Ra mắt trang xuất hóa đơn nhanh cho nhân viên thanh toán bằng quỹ phúc lợi',
        description: 'Thu hút lượng lớn khách trả phí mới với ARPU cao.',
        impactHint: '+$18K Chi phí quý, +3% Người dùng, -2 Tinh thần',
        effect: { burnDelta: 18_000, usersMultiplier: 1.03, moraleDelta: -2 },
      },
      {
        id: 'hr_bulk_gift_cards',
        label: 'Bán thẻ quà tặng doanh nghiệp số lượng lớn với chiết khấu nhẹ',
        description: 'Bơm tiền mặt ngay trong quý nhưng giảm nhẹ ARPU.',
        impactHint: '+$10K Tiền mặt, +4% Người dùng, -3% ARPU',
        effect: { cashDelta: 10_000, usersMultiplier: 1.04, arpuMultiplier: 0.97 },
      },
      {
        id: 'partner_hr_platforms',
        label: 'Tích hợp trực tiếp vào các nền tảng quản trị nhân sự phổ biến',
        description: 'Mở kênh phân phối bền vững và nâng định giá dài hạn.',
        impactHint: '+$10K Chi phí quý, +4 Chất lượng SP, +0.1x Định giá',
        effect: { burnDelta: 10_000, productDelta: 4, valuationMultiplierDelta: 0.1 },
      },
    ],
  },
];
