import { BarChart3, Landmark, Layers, Swords } from 'lucide-react';

export type MobileSection = 'overview' | 'actions' | 'market';

interface MobileBottomNavProps {
  activeSection: MobileSection;
  selectedActionsCount: number;
  hasLiveRoom: boolean;
  hasIpoed: boolean;
  ipoTicker: string | null;
  canIpo: boolean;
  onChangeSection: (section: MobileSection) => void;
  onOpenIpo: () => void;
}

export function MobileBottomNav({
  activeSection,
  selectedActionsCount,
  hasLiveRoom,
  hasIpoed,
  ipoTicker,
  canIpo,
  onChangeSection,
  onOpenIpo,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Điều hướng nhanh trên di động"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        <button
          type="button"
          onClick={() => onChangeSection('overview')}
          aria-current={activeSection === 'overview' ? 'page' : undefined}
          className={`flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            activeSection === 'overview'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Tổng quan</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeSection('actions')}
          aria-current={activeSection === 'actions' ? 'page' : undefined}
          className={`relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            activeSection === 'actions'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Layers className="h-4 w-4" aria-hidden="true" />
          <span className="tabular-nums">
            Hành động ({selectedActionsCount}/2)
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChangeSection('market')}
          aria-current={activeSection === 'market' ? 'page' : undefined}
          className={`relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            activeSection === 'market'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Swords className="h-4 w-4" aria-hidden="true" />
          <span>
            Thị trường
            {hasLiveRoom ? ' ●' : ''}
          </span>
        </button>

        {hasIpoed && ipoTicker ? (
          <div
            className="flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300"
            title="Công ty đã niêm yết đại chúng"
          >
            <Landmark className="h-4 w-4" aria-hidden="true" />
            <span className="font-mono">${ipoTicker}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenIpo}
            className={`flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              canIpo
                ? 'text-amber-600 dark:text-amber-300'
                : 'text-[var(--text-secondary)] hover:text-amber-600 dark:hover:text-amber-200'
            }`}
          >
            <Landmark className="h-4 w-4" aria-hidden="true" />
            <span>IPO{canIpo ? ' ●' : ''}</span>
          </button>
        )}
      </div>
    </nav>
  );
}
