import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Rocket } from 'lucide-react';
import type { IndustryOption, RunProfile } from '../services/telemetry';

interface RunSetupModalProps {
  initialProfile: RunProfile | null;
  onStart: (profile: RunProfile) => void;
}

const INDUSTRIES: IndustryOption[] = [
  'SaaS',
  'FinTech',
  'AI',
  'E-commerce',
  'EdTech',
];

export function RunSetupModal({ initialProfile, onStart }: RunSetupModalProps) {
  const [founderName, setFounderName] = useState(
    initialProfile?.founderName ?? 'Founder',
  );
  const [companyName, setCompanyName] = useState(
    initialProfile?.companyName ?? 'NovaFlow AI',
  );
  const [industry, setIndustry] = useState<IndustryOption>(
    initialProfile?.industry ?? 'SaaS',
  );
  const [error, setError] = useState<string | null>(null);
  const founderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    founderInputRef.current?.focus();
    founderInputRef.current?.select();
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanFounder = founderName.trim();
    const cleanCompany = companyName.trim();

    if (!cleanFounder) {
      setError('Vui lòng nhập tên Founder.');
      return;
    }
    if (!cleanCompany) {
      setError('Vui lòng nhập tên Startup.');
      return;
    }

    setError(null);
    onStart({
      founderName: cleanFounder.slice(0, 80),
      companyName: cleanCompany.slice(0, 80),
      industry,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="run-setup-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-zinc-700 bg-zinc-900 p-6"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Rocket className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="run-setup-title"
              className="text-lg font-semibold text-zinc-50"
            >
              Khởi tạo Startup mới
            </h2>
            <p className="text-xs text-zinc-400">
              Thông tin dùng để ghi nhận bảng xếp hạng &amp; nhật ký chiến thuật.
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="founder-name-input"
              className="block text-xs font-medium text-zinc-300"
            >
              Tên Founder
            </label>
            <input
              ref={founderInputRef}
              id="founder-name-input"
              type="text"
              maxLength={80}
              value={founderName}
              onChange={(e) => setFounderName(e.target.value)}
              placeholder="Ví dụ: Minh Nguyễn"
              className="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="company-name-input"
              className="block text-xs font-medium text-zinc-300"
            >
              Tên Startup
            </label>
            <input
              id="company-name-input"
              type="text"
              maxLength={80}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ví dụ: NovaFlow AI"
              className="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="industry-select"
              className="block text-xs font-medium text-zinc-300"
            >
              Ngành nghề
            </label>
            <select
              id="industry-select"
              value={industry}
              onChange={(e) => setIndustry(e.target.value as IndustryOption)}
              className="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
            >
              {INDUSTRIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-400">
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          Bắt đầu Quý 1
        </button>
      </form>
    </div>
  );
}
