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
| `npm run typecheck` | Chạy typecheck cho cả client (`src/`) lẫn serverless API (`api/`) |
| `npm run typecheck:client` | Typecheck riêng phần client (`tsconfig.json`) |
| `npm run typecheck:api` | Typecheck riêng phần serverless API (`tsconfig.api.json`) |
| `npm test` | Chạy toàn bộ bộ test Vitest |
| `npx vite-node balance_sim.ts` | Chạy mô phỏng cân bằng kinh tế Monte Carlo (300 ván / chiến lược / độ khó) |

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

## Triển khai

Dự án cấu hình sẵn rewrite SPA và serverless endpoints cho **Vercel** tại `vercel.json`. Nếu chạy chế độ offline/local không cấu hình Supabase, game vẫn chơi được đầy đủ ở chế độ đơn và lưu tiến trình qua `localStorage`.

## Playtest & Thu thập tín hiệu

Xem kịch bản quan sát 5–10 người chơi, checklist 3 tín hiệu UX (quý bỏ cuộc, hiểu lý do thua/Exit, đọc hiểu Runway/Waterfall) và cách trích xuất log cục bộ không PII tại [PLAYTEST.md](PLAYTEST.md).
