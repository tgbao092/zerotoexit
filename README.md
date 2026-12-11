# Zero-to-Exit

Trình mô phỏng chiến lược & tài chính startup (**Zero-to-Exit**): điều hành công ty qua 16 quý (Standard) hoặc không giới hạn (Endless Mode) across 4 ngành (**SaaS / AI**, **FinTech**, **Commerce**, **EdTech / Health**), với PRNG tất định (`mulberry32`), xác minh replay phía server, bảng xếp hạng, Daily Challenge và phòng chơi Multiplayer thời gian thực.

## Yêu cầu hệ thống

- Node.js >= 20
- npm >= 10
- Tài khoản Supabase & Vercel (tùy chọn, nếu bật lưu cloud, bảng xếp hạng, xác minh seed và multiplayer)

## Cài đặt & Chạy local

```bash
npm install
npm run dev
```

Ứng dụng chạy mặc định tại `http://localhost:5173`.

## Các lệnh kiểm tra & build

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Khởi chạy Vite dev server |
| `npm run build` | Typecheck client (`tsc -b`) và build production bundle (`dist/`) |
| `npm run typecheck` | Chạy typecheck cho cả client (`src/`), serverless API (`api/`) và các script ở thư mục gốc |
| `npm run typecheck:client` | Typecheck riêng phần client (`tsconfig.json`) |
| `npm run typecheck:api` | Typecheck riêng phần serverless API (`tsconfig.api.json`) |
| `npm run typecheck:node` | Typecheck riêng các script Node/Vite ở thư mục gốc (`tsconfig.node.json`) |
| `npm test` | Chạy toàn bộ bộ test Vitest |
| `npm run sim` | Chạy mô phỏng cân bằng kinh tế Monte Carlo (300 ván / chiến lược / độ khó) |

## Cấu hình biến môi trường

Tạo file `.env` (local) hoặc cấu hình trên Vercel Environment Variables:

### Client (`VITE_*`)

| Biến | Bắt buộc | Mô tả |
|---|---|---|
| `VITE_SUPABASE_URL` | Khi bật cloud/auth | URL dự án Supabase |
| `VITE_SUPABASE_ANON_KEY` | Khi bật cloud/auth | Anon public key của Supabase |

### Server / Vercel API (`api/*`)

| Biến | Bắt buộc | Mô tả |
|---|---|---|
| `SUPABASE_URL` | Khi bật verify server | URL dự án Supabase (fallback về `VITE_SUPABASE_URL` nếu chưa đặt) |
| `SUPABASE_SERVICE_ROLE_KEY` | Khi bật verify server | Service Role Key của Supabase dùng cho `api/start-run.ts`, `api/submit-run.ts`, `api/multiplayer.ts` (tuyệt đối không lộ ra client) |
| `RUN_SEED_SECRET` | Khi bật verify server | Chuỗi bí mật HMAC dùng để ký và xác minh `seedToken` / phiên multiplayer trên server |

## Khởi tạo cơ sở dữ liệu (Supabase Migrations)

`supabase/migrations/` là nguồn SQL chính thức duy nhất. Chạy lần lượt 6 file theo thứ tự trong Supabase SQL Editor hoặc `supabase db push`:

1. `supabase/migrations/001_core_schema.sql` — Bảng `startup_runs`, `quarterly_logs`, `multiplayer_rooms`, `multiplayer_players`, `saved_runs`, indexes & Realtime.
2. `supabase/migrations/002_security_rls_and_leaderboard.sql` — Khóa ghi trực tiếp trên `startup_runs`/`quarterly_logs`, gỡ RPC cũ `submit_completed_run`, bật RLS theo chủ sở hữu cho `saved_runs`.
3. `supabase/migrations/003_seed_tokens_and_multiplayer_hardening.sql` — Tạo `run_seed_tokens`, `multiplayer_auctions`, khóa ghi trực tiếp `multiplayer_players` & `multiplayer_auctions`.
4. `supabase/migrations/004_lock_multiplayer_rooms.sql` — Khóa toàn bộ quyền ghi trực tiếp từ client trên `multiplayer_rooms` (mọi thao tác tạo/vào/cập nhật/rời phòng đi qua `api/multiplayer.ts`).
5. `supabase/migrations/005_run_seed_tokens_service_role_grant.sql` — Cấp quyền tường minh cho `service_role` trên `public.run_seed_tokens` (giữ nguyên RLS và khóa hoàn toàn `anon`/`authenticated`).
6. `supabase/migrations/006_grant_all_tables_to_service_role.sql` — Cấp đầy đủ quyền `SELECT/INSERT/UPDATE/DELETE` cho `service_role` trên toàn bộ bảng & sequence hiện tại lẫn tương lai trong `public` (ngăn lỗi `permission denied for table startup_runs` / các bảng khác khi chạy qua `SUPABASE_SERVICE_ROLE_KEY`), đồng thời khẳng định lại RLS và khóa ghi từ client.

## Triển khai

Dự án cấu hình sẵn rewrite SPA và serverless endpoints cho **Vercel** tại `vercel.json`. Nếu chạy chế độ offline/local không cấu hình Supabase, game vẫn chơi được đầy đủ ở chế độ đơn và lưu tiến trình qua `localStorage`.

## Checklist kiểm chứng thực tế (Supabase / Vercel / UI)

1. **Supabase RLS:** Chạy đủ 6 migrations `001..006`, kiểm tra `anon` và `authenticated` bị từ chối `INSERT/UPDATE/DELETE` trực tiếp vào `startup_runs`, `quarterly_logs`, `run_seed_tokens`, `multiplayer_rooms`, `multiplayer_players`, `multiplayer_auctions`; `saved_runs` chỉ cho phép chính chủ (`auth.uid() = user_id`).
2. **Vercel Serverless API:** Kiểm tra biến môi trường `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RUN_SEED_SECRET` đã cấu hình trên Production/Preview; test thực tế `POST /api/start-run` (trả `200` + `seedToken`, vượt ngưỡng trả `429`), `POST /api/submit-run` (chặn `401` nếu Daily Challenge chưa đăng nhập, chặn `400/409` nếu tái sử dụng `seedToken`).
3. **Multiplayer Realtime:** Mở 2 trình duyệt (1 host, 1 guest/user), tạo phòng → vào phòng → bắt đầu → đồng bộ tiến độ quý & đấu giá `multiplayer_auctions` qua Supabase Realtime.
4. **UI & Responsive:** Kiểm tra nhanh trên desktop & mobile ở cả Light/Dark mode: `HowToPlayModal`, `FundraisingModal`, `EndgameModal` (Exit Waterfall cho cả thắng và `waterfall_wipeout`) và nút `Sao chép log playtest`.

## Playtest & Thu thập tín hiệu

Xem kịch bản quan sát 5–10 người chơi, checklist 3 tín hiệu UX (quý bỏ cuộc, hiểu lý do thua/Exit, đọc hiểu Runway/Waterfall) và cách trích xuất log cục bộ không PII tại [PLAYTEST.md](PLAYTEST.md).
