# Zero to Exit — GDD 2D MVP (Hybrid Diorama)

## 1. Mục tiêu & Giới hạn
- Mục tiêu: Game quản lí khởi nghiệp 2D giải trí nhẹ, chạy gọn trong 1 màn hình không cuộn (tỉ lệ 16:9 trên laptop Windows, giữ nguyên thanh tab điều hướng bên trái).
- Stack: React + TypeScript + Tailwind CSS + Supabase (giữ nguyên migrations 001–008 & luồng auto-IPO waterfall).
- Hạn hoàn thành: Trước 11/01/2027.

## 2. Cơ chế thời gian (Auto-Tick 2B*)
- Tiến độ quý: Đọc động `quarter` và `maxQuarters` (`16` ở chế độ `standard`, `1000` ở chế độ `endless`), không ghi cứng `/16`.
- Chơi đơn (Single-player): Thanh tiến độ quý và cụm nút `Pause / 1x / 2x` (mặc định `1x`) đặt ở `HeaderBar.tsx`. Tự động Pause khi bật thẻ đánh đổi hoặc sự kiện đối thủ/C-Level; đóng popup người chơi bấm tiếp hoặc tự chạy lại.
- Chơi nhiều người (Multiplayer): Giữ đồng bộ theo quý/lượt (hoặc đồng hồ chung của phòng), ẩn nút Pause cá nhân để tránh lệch trạng thái giữa các tab.

## 3. Mặt bằng văn phòng 2D & Ngưỡng 3 cấp độ hình ảnh
- Cảnh trung tâm là ảnh nền 2D tĩnh dùng `object-cover` trong khung 16:9, hiển thị số liệu định lượng ngay cạnh nhãn từng vùng. Không dùng `cash` để xét nâng cấp vì dao động mạnh theo chi tiêu và gọi vốn (`founderCash` chỉ dùng hiển thị sau IPO nếu bán secondary).
- Tier 1 (Startup nhỏ / coworking): Trạng thái mặc định khi bắt đầu ván mới.
- Tier 2 (Văn phòng tăng trưởng): `valuation >= 1_500_000` ($1.5M) hoặc tùy chọn `revenue >= 70_000`; dự phòng `quarter >= 7` (trùng nhịp sang `efficiency_era` ở Q8).
- Tier 3 (Trụ sở HQ / tiền IPO): `valuation >= 5_500_000` ($5.5M, dùng lại `IPO_THRESHOLDS.endgameAcquisitionValuation` trong `src/engine/difficulty.ts`) hoặc `hasIpoed`; dự phòng `quarter >= 13`.
- Quy tắc chuyển bậc: Giữ đơn điệu tăng trong cùng một ván bằng `Math.max(prevTier, nextTier)` để tránh tụt cấp tạm thời khi sốc thị trường; đặt lại về Tier 1 khi tạo ván mới. (Có thể dùng `fundingRound` `0..3` để đổi huy hiệu/phụ kiện nhẹ trên HUD.)

## 4. Các điểm tương tác (Hotspot — tối đa 5 vùng)
1. Bàn C-Level (`executives`) → mở thẻ đánh đổi chiến lược / quyết định điều hành.
2. Khu Sản phẩm & Công nghệ (`departments.engineers`) → tạm mở chung tab `actions` (`Thẻ hành động`) để phát triển sản phẩm & `users`.
3. Khu Kinh doanh & Vận hành (`departments.sales`, `departments.ops`) → tạm mở chung tab `actions` (`Thẻ hành động`) để quản lí doanh thu & vận hành.
4. Bảng Thị trường (`marketSentiment`) → phản ánh 4 trạng thái `'tech_wave' | 'capital_boom' | 'macro_caution' | null` (theo `MARKET_SENTIMENT_CONFIG` ở `src/engine/constants.ts`) và biến động đối thủ.
5. Cửa sổ IPO / Trạng thái quý (`quarter`, `maxQuarters`, `hasIpoed`) → hiển thị trạng thái quý & IPO; khi `hasIpoed === false` mở modal điều kiện IPO, khi `hasIpoed === true` mở `Chỉ số & Biểu đồ` (`analytics`). Thanh tiến độ và cụm `Pause / 1x / 2x` đặt ở `HeaderBar.tsx` (chỉ hiện ở chơi đơn).

## 5. Phân chia nguồn hình ảnh
- Google Stitch: Bộ khung HUD, thanh tab trái, thanh điều khiển tốc độ, modal sự kiện (xuất React + Tailwind dựa trên `DESIGN.md`).
- Ảnh nền văn phòng 2D (3 cấp): Tạo/ghép tĩnh ngoài Stitch (Canva hoặc asset 2D miễn phí CC0), xuất WebP nén nhẹ đặt trong `public/office/` (`tier1.webp`, `tier2.webp`, `tier3.webp`).

## 6. Loại khỏi MVP (không làm trước 11/01/2027)
- Không làm nhân vật tự tìm đường (pathfinding), va chạm vật lí, hoặc kéo-thả bàn ghế theo ô lưới.
- Không viết lại server-authoritative clock cho Pause/Tua trong multiplayer.
- Không nhúng engine rời (Godot/Unity/Phaser).