# Kịch bản & Checklist Playtest (5–10 người chơi)

Tài liệu này phục vụ các phiên playtest quan sát 5–10 người chơi mới để kiểm chứng mức độ dễ hiểu của chỉ số tài chính, lý do thua/Exit và luồng chơi end-to-end mà không làm lộ dữ liệu cá nhân hay ảnh hưởng đến tính tất định của game.

## 1. Cấu trúc phiên quan sát (10–15 phút / người)

1. **Chuẩn bị (1 phút):**
   - Mở game ở chế độ Standard (hoặc Hard nếu người chơi đã quen game chiến lược).
   - Không giải thích trước luật chơi; để người chơi tự đọc `HowToPlayModal` và bắt đầu ván mới.
2. **Chơi tự do & Think-Aloud (8–10 phút):**
   - Khuyến khích người chơi nói thành tiếng khi chọn thẻ hành động, đọc cảnh báo Runway, chọn Term Sheet gọi vốn hoặc xử lý sự kiện.
   - Người quan sát **không gợi ý nước đi**, chỉ ghi nhận điểm dừng/bối rối.
3. **Phỏng vấn nhanh cuối ván (2–4 phút):**
   - Hỏi 3 câu ngắn dựa trên màn hình kết thúc (bao gồm mục **Phân tích sau ván · Quyết định bước ngoặt (Runway & Tinh thần)** trên `EndgameModal`) hoặc lúc người chơi bấm bỏ ván.

## 2. Checklist 3 tín hiệu cần đo

- [ ] **Tín hiệu 1 — Quý dừng / bỏ cuộc (`quarter` & `outcome`):**
  - Ghi lại quý kết thúc hoặc quý người chơi bấm `Chơi lại` / hủy ván dở (`outcome: "abandoned"`).
  - Mục tiêu: phát hiện điểm rơi bỏ cuộc sớm (thường Q2–Q5 do thiếu tiền bất ngờ hoặc quá tải thông tin).
- [ ] **Tín hiệu 2 — Mức độ hiểu nguyên nhân thua / Exit:**
  - Người chơi có trả lời đúng ngay lý do ván kết thúc trong 1 câu không?
  - Bao phủ đủ 7 kết cục: `bankruptcy` (cạn tiền `cash <= 0`), `burnout` (`Morale <= 0` trong 4 quý liên tiếp; hồi phục `> 0` reset chuỗi; cảnh báo Morale thấp `< 50` / `< 25` không phải Burnout), `waterfall_wipeout` (trả nợ Convertible Note rồi so sánh Liq. Pref với pro-rata NĐT — chỉ áp dụng phương án lớn hơn — làm Founder nhận `$0`), `unprofitable_exit` (Hard hết 16 quý nhưng `revenue < burn`, chưa đạt M&A/IPO), `sme` (trụ 16 quý, Founder payout `> 0`, dưới ngưỡng M&A/IPO; Standard không bắt buộc doanh thu >= burn, Hard yêu cầu doanh thu >= burn), `acquisition` (chấp nhận M&A giữa trận dùng đúng giá deal qua Exit Waterfall, hoặc hết 16 quý đạt Standard ≥ `$5.50M` / Hard ≥ `$7.50M` và Founder payout ≥ `$1.50M`), `ipo` (tách rõ **IPO chủ động**: Primary sau phí vào quỹ công ty, Secondary sau phí về Founder, Market Cap không phải tiền mặt; mở khóa Standard ARR ≥ `$1.60M` / Định giá ≥ `$12.00M` / SP ≥ 70 / có lãi hoặc Q6+ vs Hard ARR ≥ `$2.00M` / Định giá ≥ `$18.00M` / SP ≥ 75 / có lãi / Cổ phần ≥ 35% / Morale ≥ 50 / Nợ KT ≤ 45; ghi nhận **IPO tự động Q16**: Standard ≥ `$16.00M` & DT quý ≥ `$450K`, Hard ≥ `$20.00M`, DT quý ≥ `$550K` & Founder ≥ `$4.00M` — hiện engine đi qua Exit Waterfall).
- [ ] **Tín hiệu 3 — Đọc hiểu Runway, Liquidation Preference, Exit Waterfall & Phân biệt IPO/Standard/Hard:**
  - Người chơi có hiểu ý nghĩa nhãn `Runway` (số tháng sống sót / tự chủ dòng tiền) trên thanh Header không?
  - Người chơi có phân biệt được **IPO chủ động** (Primary/Secondary & Market Cap ≠ tiền mặt) với **M&A Exit Waterfall** (dùng đúng giá deal; trả nợ → so sánh Liq. Pref với pro-rata NĐT lấy phần lớn hơn), và **cảnh báo Morale thấp** với **Burnout 4 quý liên tiếp** không?
  - Khi gọi vốn, người chơi có phân biệt được `Clean 1x`, `Aggressive 2x Liq. Pref` và `Convertible Note` không?
  - Trên `EndgameModal`, người chơi có nhận diện rõ nhãn độ khó (`Standard` / `Hard`), đọc được bảng **Exit Waterfall** / **Kế toán IPO**, và liên kết được 2–3 **quyết định bước ngoặt** với biến động Runway & Tinh thần không?

## 3. Thu thập log playtest cục bộ (Không PII)

Mỗi ván hoàn thành hoặc bị bỏ ngang (từ Quý 2 trở lên hoặc đã có quyết định) đều được lưu cục bộ vào vòng đệm tối đa 30 bản ghi tại `localStorage` key `zte_playtest_summaries_v1`. Log chỉ chứa các chỉ số game (`outcome`, `quarter`, `industry`, `difficulty`, `cash`, `revenue`, `burnRate`, `valuation`, `morale`, `equityPct`, `convertibleDebt`, `liquidationPrefClaim`, `founderPayout`, `fundingRoundsCount`, `avgDecisionMs`) — **tuyệt đối không lưu tên người chơi, tên công ty, email, `userId` hay `seedToken`**.

- **Cách lấy nhanh 1 ván vừa xong:** Bấm nút **`Sao chép log playtest`** ở góc trên bên phải màn hình `EndgameModal` và dán vào bảng tổng hợp.
- **Cách xuất toàn bộ phiên trên máy (bao gồm cả ván bỏ ngang):** Mở Console trình duyệt và chạy:

```js
copy(JSON.parse(localStorage.getItem('zte_playtest_summaries_v1') || '[]'))
```

## 4. Mẫu bảng ghi chép nhanh

| Người chơi | Ngành / Mode | Quý dừng | Kết cục (`outcome`) | Hiểu lý do thua/Exit? (1–5) | Đọc hiểu Waterfall / Runway? (1–5) | Ghi chú điểm bối rối |
|---|---|---:|---|---:|---:|---|
| P1 | SaaS / Standard | | | | | |
| P2 | FinTech / Standard | | | | | |
| P3 | Commerce / Standard | | | | | |
| P4 | EdTech / Standard | | | | | |
| P5 | Tự chọn / Hard | | | | | |
