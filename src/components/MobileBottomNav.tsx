import { BarChart3, Layers, Swords } from 'lucide-react';

export type MobileSection = 'overview' | 'actions' | 'market';

interface MobileBottomNavProps {
  activeSection: MobileSection;
  selectedActionsCount: number;
  hasLiveRoom: boolean;
  onChangeSection: (section: MobileSection) => void;
}

export function MobileBottomNav({
  activeSection,
  selectedActionsCount,
  hasLiveRoom,
  onChangeSection,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Điều hướng nhanh trên di động"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-slate-950/95 backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-3">
        <button
          type="button"
          onClick={() => onChangeSection('overview')}
          aria-current={activeSection === 'overview' ? 'page' : undefined}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            activeSection === 'overview'
              ? 'text-emerald-400'
              : 'text-slate-400 hover:text-zinc-200'
          }`}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Tổng quan</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeSection('actions')}
          aria-current={activeSection === 'actions' ? 'page' : undefined}
          className={`relative flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            activeSection === 'actions'
              ? 'text-emerald-400'
              : 'text-slate-400 hover:text-zinc-200'
          }`}
        >
          <Layers className="h-4 w-4" aria-hidden="true" />
          <span>
            Hành động ({selectedActionsCount}/2)
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChangeSection('market')}
          aria-current={activeSection === 'market' ? 'page' : undefined}
          className={`relative flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            activeSection === 'market'
              ? 'text-emerald-400'
              : 'text-slate-400 hover:text-zinc-200'
          }`}
        >
          <Swords className="h-4 w-4" aria-hidden="true" />
          <span>
            Đối thủ &amp; Log
            {hasLiveRoom ? ' ●' : ''}
          </span>
        </button>
      </div>
    </nav>
  );
}
