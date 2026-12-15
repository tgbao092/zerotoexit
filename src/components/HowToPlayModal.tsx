import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Dices,
  Gauge,
  Landmark,
  Rocket,
  Trophy,
  X,
} from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

type GuideTabId = 'goal' | 'metrics' | 'loop' | 'ipo';

const TABS: Array<{ id: GuideTabId; label: string }> = [
  { id: 'goal', label: '1. Mục tiêu' },
  { id: 'metrics', label: '2. 5 Chỉ số Vàng' },
  { id: 'loop', label: '3. 1 Quý & Rủi ro' },
  { id: 'ipo', label: '4. Bí kíp IPO' },
];

export function HowToPlayModal({ onClose }: HowToPlayModalProps) {
  const [activeTab, setActiveTab] = useState<GuideTabId>('goal');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const currentIdx = TABS.findIndex((t) => t.id === activeTab);
  const nextTab = currentIdx >= 0 && currentIdx < TABS.length - 1 ? TABS[currentIdx + 1] : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-title"
    >
      <div className="my-auto w-full max-w-2xl rounded-xl border border-emerald-300 bg-[var(--bg-surface)] p-5 shadow-xl dark:border-emerald-500/40 dark:shadow-[0_0_36px_rgba(16,185,129,0.14)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-400">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="how-to-play-title"
                className="text-base font-semibold text-[var(--text-primary)] sm:text-lg"
              >
                Cẩm nang Khởi nghiệp Zero-to-Exit
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Nắm luật chơi &amp; thuật ngữ tài chính chỉ trong 30 giây
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn chơi"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Các mục hướng dẫn"
          className="mt-4 grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 sm:grid-cols-4"
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                activeTab === tab.id
                  ? 'border border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-4 max-h-[58dvh] overflow-y-auto pr-1 text-xs leading-relaxed text-[var(--text-secondary)]">
          {activeTab === 'goal' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/5">
                <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  <span>3 Con đường Chiến thắng (Exit)</span>
                </div>
                <ul className="space-y-1.5">
                  <li>
                    <strong className="text-[var(--text-primary)]">1. Chủ động IPO lên sàn:</strong>{' '}
                    Đạt chuẩn niêm yết (ARR ≥ $1.60M, Định giá ≥ $12.00M, SP ≥ 70) để rung chuông IPO bất cứ lúc nào, hoặc tiếp tục chơi Endless Mode hậu IPO.
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">2. Bán mình M&amp;A giá cao:</strong>{' '}
                    Chấp nhận thư chào mua giữa trận (chia theo giá thương vụ qua Exit Waterfall) hoặc đạt chuẩn M&amp;A khi hết 16 quý (Standard: Định giá ≥ $5.50M; Hard: Định giá ≥ $7.50M và Founder thực nhận ≥ $1.50M sau Waterfall).
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">3. Trụ vững 16 Quý (SME):</strong>{' '}
                    Sống sót hết 16 quý với phần Founder thực nhận &gt; $0 (khi định giá dưới ngưỡng M&amp;A/IPO). Standard không bắt buộc Doanh thu ≥ Burn; chế độ Hard yêu cầu Doanh thu ≥ Burn để nhận SME.
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-500/35 dark:bg-rose-500/5">
                <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <span>4 Điều kiện Thua cuộc</span>
                </div>
                <ul className="space-y-1.5">
                  <li>
                    <strong className="text-rose-800 dark:text-rose-200">Phá sản (Cash ≤ $0):</strong>{' '}
                    Cuối quý tiền mặt về 0 hoặc âm là công ty đóng cửa ngay.
                  </li>
                  <li>
                    <strong className="text-rose-800 dark:text-rose-200">Kiệt sức (Morale ≤ 0):</strong>{' '}
                    Tinh thần đội ngũ chạm đáy 0/100 khiến nhân sự nòng cốt nghỉ việc hàng loạt.
                  </li>
                  <li>
                    <strong className="text-rose-800 dark:text-rose-200">Thoái vốn trắng tay (Waterfall Wipeout):</strong>{' '}
                    Khi Exit nhưng Nợ Convertible Note + Ưu tiên thanh lý (Liquidation Preference) của nhà đầu tư nuốt trọn giá trị bán công ty → Founder thực nhận $0.
                  </li>
                  <li>
                    <strong className="text-rose-800 dark:text-rose-200">Chưa tự chủ dòng tiền cuối trận (Hard):</strong>{' '}
                    Ở chế độ Hard, nếu hết 16 quý mà Doanh thu &lt; Burn Rate và chưa đạt chuẩn M&amp;A/IPO thì không được tính SME.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'metrics' && (
            <div className="space-y-2.5">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                <Gauge className="h-4 w-4" aria-hidden="true" />
                <span>5 Chỉ số Vàng cần theo dõi mỗi quý</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="font-semibold text-emerald-700 dark:text-emerald-300">1. Tiền mặt (Cash)</div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Quỹ tiền đang có trong ngân hàng. Cuối quý: <code className="text-[var(--text-primary)]">Cash mới = Cash cũ + Doanh thu - Burn Rate</code>.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="font-semibold text-amber-700 dark:text-amber-300">2. Burn Rate (Tiền đốt/quý)</div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Tổng chi phí vận hành, lương C-Level và chi phí thẻ hành động trong quý. Tối ưu vận hành hoặc thuê CFO giúp hạ burn.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 sm:col-span-2">
                  <div className="font-semibold text-sky-700 dark:text-sky-300">3. Runway (Số tháng sống sót)</div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Công thức: <code className="text-[var(--text-primary)]">Runway = Cash / ((Burn - Revenue) / 3)</code>. Ví dụ: Cash $200K, mỗi quý đốt ròng $100K → còn sống được <strong>6 tháng</strong> (2 quý). Nếu Doanh thu ≥ Burn Rate, bạn đạt <strong>Tự chủ dòng tiền</strong>!
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="font-semibold text-[var(--text-primary)]">4. ARPU (Doanh thu / User)</div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Số tiền bình quân mỗi người dùng mang lại. Đẩy Sales B2B hoặc nâng Chất lượng SP sẽ tăng mạnh doanh thu trên cùng tập khách.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="font-semibold text-cyan-700 dark:text-cyan-300">5. Valuation (Định giá)</div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Tăng theo cấp số nhân nhờ Doanh thu định kỳ (ARR), Chất lượng SP, gọi vốn &amp; hệ số từ CFO/Tin tức thị trường.
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-500/5 sm:col-span-2">
                  <div className="font-semibold text-amber-800 dark:text-amber-200">
                    6. Liquidation Preference &amp; Exit Waterfall (Thứ tự chia tiền khi Exit)
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Khi bán công ty hoặc IPO, tiền thương vụ được chia đúng một lần theo thứ tự: <strong className="text-[var(--text-primary)]">1) Trả nợ Convertible Note → 2) Ưu tiên Nhà đầu tư (1x–2x vốn rót, không cộng dồn với phần cổ phần thường) → 3) Phần còn lại mới chia cho Founder</strong>. Ví dụ: gọi $1M gói <code className="text-[var(--text-primary)]">2x Liq. Pref</code> nghĩa là nhà đầu tư chọn lấy tối đa $2M (nếu lớn hơn tỷ lệ cổ phần) trước khi phần dư về Founder.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'loop' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                <div className="mb-2 font-semibold text-[var(--text-primary)]">
                  Nhịp chơi chuẩn trong 1 Quý (4 bước)
                </div>
                <ol className="space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                  <li>
                    <strong className="text-emerald-700 dark:text-emerald-300">Bước 1 · Đọc tin thị trường:</strong>{' '}
                    Thanh tin tức Việt Nam thật quyết định <em>Tâm lý Thị trường</em> (Sóng AI, Dòng vốn Sôi động, hay Thận trọng Vĩ mô).
                  </li>
                  <li>
                    <strong className="text-sky-700 dark:text-sky-300">Bước 2 · Nhân sự C-Level &amp; M&amp;A:</strong>{' '}
                    Tuyển CTO/CMO/CFO ở cột phải hoặc mua lại đối thủ yếu nếu đủ tiền mặt.
                  </li>
                  <li>
                    <strong className="text-amber-700 dark:text-amber-300">Bước 3 · Chọn đúng 2 thẻ hành động:</strong>{' '}
                    Phối hợp thẻ vận hành an toàn với thẻ rủi ro cao rồi bấm <strong>Chốt Quý</strong>.
                  </li>
                  <li>
                    <strong className="text-fuchsia-700 dark:text-fuchsia-300">Bước 4 · Xử lý sự kiện cuối quý:</strong>{' '}
                    Chọn phương án ứng phó biến cố để hệ thống chốt dòng tiền &amp; chuyển sang quý mới.
                  </li>
                </ol>
              </div>

              <div className="rounded-lg border border-fuchsia-200 bg-fuchsia-50/70 p-3.5 dark:border-fuchsia-500/35 dark:bg-fuchsia-500/5">
                <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                  <Dices className="h-4 w-4" aria-hidden="true" />
                  <span>Thẻ Đánh cược (Gamble) &amp; Sức mạnh C-Level</span>
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  Mỗi quý có 3 thẻ rủi ro xoay vòng. Thẻ có nhãn <strong>ĐÁNH CƯỢC</strong> hiển thị rõ tỷ lệ thắng (%) và phần thưởng/hình phạt. Thuê đúng nhân sự C-Level sẽ tăng trực tiếp tỷ lệ thắng:
                </p>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[var(--text-secondary)]">
                  <li>• <strong>CTO:</strong> +15% tỷ lệ thắng <em>Đặt cược Lõi AI</em>, tăng SP mỗi quý.</li>
                  <li>• <strong>CFO:</strong> +20% tỷ lệ thắng <em>Lách khe Pháp lý Sandbox</em>, giảm burn nền &amp; pha loãng gọi vốn.</li>
                  <li>• <strong>CMO:</strong> +8% tỷ lệ thắng các thẻ <em>Viral / PR</em>, tăng trưởng người dùng tự nhiên.</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'ipo' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3.5 dark:border-amber-500/35 dark:bg-amber-500/10">
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-200">
                  <Landmark className="h-4 w-4" aria-hidden="true" />
                  <span>4 Điều kiện mở khóa nút Đăng ký IPO</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Doanh thu quy năm (ARR) ≥ $1.60M</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Định giá công ty ≥ $12.00M</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Chất lượng sản phẩm ≥ 70/100</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Dòng tiền dương hoặc từ Quý 6+</span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                <div className="mb-2 font-semibold text-[var(--text-primary)]">
                  4 Mẹo thực chiến cho người mới
                </div>
                <ul className="space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                  <li>
                    <strong className="text-emerald-700 dark:text-emerald-300">1. Luôn giữ Runway &gt; 6 tháng:</strong>{' '}
                    Đừng chờ còn 1 quý mới gọi vốn hoặc cắt giảm chi phí — một sự kiện xấu có thể làm bạn phá sản ngay.
                  </li>
                  <li>
                    <strong className="text-cyan-700 dark:text-cyan-300">2. Gọi vốn khi sản phẩm đủ mạnh:</strong>{' '}
                    Gọi Seed/Series A khi đã có doanh thu và CFO giúp giảm pha loãng; tránh lạm dụng gói <em>2x Liq. Pref</em> hay <em>Convertible Note</em> kẻo bị Waterfall Wipeout nếu Exit nhỏ.
                  </li>
                  <li>
                    <strong className="text-amber-700 dark:text-amber-300">3. Canh sóng tin tức thị trường:</strong>{' '}
                    Khi thấy huy hiệu <em>Dòng vốn Sôi động</em> hãy ưu tiên gọi vốn hoặc IPO (+12% định giá).
                  </li>
                  <li>
                    <strong className="text-sky-700 dark:text-sky-300">4. Thâu tóm đối thủ yếu (M&amp;A):</strong>{' '}
                    Khi dư tiền mặt, mua lại đối thủ ở tab Đối thủ giúp cộng dồn người dùng, tăng ARPU và bứt tốc định giá.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-4">
          <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
            Mục {currentIdx + 1} / {TABS.length}
          </span>
          <div className="flex items-center gap-2">
            {nextTab && (
              <button
                type="button"
                onClick={() => setActiveTab(nextTab.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
              >
                <span>Tiếp theo</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bắt đầu chơi ngay</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
