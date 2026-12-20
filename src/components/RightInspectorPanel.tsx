import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import type {
  Competitor,
  DepartmentHeadcount,
  DepartmentId,
  Executive,
  MultiplayerAuctionState,
  MultiplayerPlayer,
  MultiplayerRoom,
  QuarterSnapshot,
} from '../engine/types';
import { CompetitorsPanel } from './CompetitorsPanel';
import { ExecutivesPanel } from './ExecutivesPanel';
import { LiveRoomPanel } from './LiveRoomPanel';
import { QuarterLog } from './QuarterLog';

export type InspectorTab = 'competitors' | 'executives' | 'multiplayer' | 'log';

interface RightInspectorPanelProps {
  competitors: Competitor[];
  departments: DepartmentHeadcount;
  executives: Executive[];
  executivePool: Executive[];
  playerCash: number;
  playerRevenue: number;
  disabled: boolean;
  onAcquire: (competitorId: string) => void;
  onHireDepartment: (department: DepartmentId) => void;
  onFireDepartment: (department: DepartmentId) => void;
  onHireExecutive: (executiveId: string) => void;
  onRetainExecutive: (executiveId: string) => void;
  onFireExecutive: (executiveId: string) => void;
  history: QuarterSnapshot[];
  room: MultiplayerRoom | null;
  players: MultiplayerPlayer[];
  localPlayerId: string;
  activeMpAuction?: MultiplayerAuctionState | null;
  onStartMpContractAuction?: () => void;
  onOfferMpTakeover?: (targetPlayer: MultiplayerPlayer) => void;
  onOpenMpAuctionModal?: () => void;
  onOpenMultiplayer: () => void;
  onLeaveRoom: () => void;
  requestedTab?: InspectorTab;
  requestNonce?: number;
}

export function RightInspectorPanel({
  competitors,
  departments,
  executives,
  executivePool,
  playerCash,
  playerRevenue,
  disabled,
  onAcquire,
  onHireDepartment,
  onFireDepartment,
  onHireExecutive,
  onRetainExecutive,
  onFireExecutive,
  history,
  room,
  players,
  localPlayerId,
  activeMpAuction,
  onStartMpContractAuction,
  onOfferMpTakeover,
  onOpenMpAuctionModal,
  onOpenMultiplayer,
  onLeaveRoom,
  requestedTab,
  requestNonce,
}: RightInspectorPanelProps) {
  const isRoomActive = Boolean(room && room.status !== 'lobby');
  const [activeTab, setActiveTab] = useState<InspectorTab>(
    () => requestedTab ?? (isRoomActive ? 'multiplayer' : 'competitors'),
  );

  useEffect(() => {
    if (isRoomActive) {
      setActiveTab('multiplayer');
    }
  }, [isRoomActive]);

  useEffect(() => {
    if (requestedTab && requestNonce) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab, requestNonce]);

  return (
    <aside
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      aria-label="Bảng theo dõi thị trường và phòng chơi"
    >
      <div
        className="grid shrink-0 grid-cols-2 gap-0.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-[11px] sm:grid-cols-4"
        role="tablist"
        aria-label="Ngăn thông tin phụ"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'competitors'}
          title="Đối thủ & Thị trường"
          onClick={() => setActiveTab('competitors')}
          className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded px-1 py-1.5 font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)] ${
            activeTab === 'competitors'
              ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="truncate">Đối thủ</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'executives'}
          title="Quản trị C-Level & Phòng ban"
          onClick={() => setActiveTab('executives')}
          className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded px-1 py-1.5 font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)] ${
            activeTab === 'executives'
              ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="truncate">C-Level</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'multiplayer'}
          title="Multiplayer Realtime"
          onClick={() => setActiveTab('multiplayer')}
          className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded px-1 py-1.5 font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)] ${
            activeTab === 'multiplayer'
              ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          {isRoomActive && (
            <span
              className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[var(--status-info)]"
              aria-hidden="true"
            />
          )}
          <span className="truncate">Live</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'log'}
          title="Nhật ký quý"
          onClick={() => setActiveTab('log')}
          className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded px-1 py-1.5 font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)] ${
            activeTab === 'log'
              ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="truncate">Nhật ký</span>
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">

      {activeTab === 'competitors' && (
        <CompetitorsPanel
          compact
          competitors={competitors}
          playerCash={playerCash}
          playerRevenue={playerRevenue}
          disabled={disabled}
          onAcquire={onAcquire}
        />
      )}

      {activeTab === 'executives' && (
        <ExecutivesPanel
          departments={departments}
          executives={executives}
          executivePool={executivePool}
          playerCash={playerCash}
          disabled={disabled}
          onHireDepartment={onHireDepartment}
          onFireDepartment={onFireDepartment}
          onHire={onHireExecutive}
          onRetain={onRetainExecutive}
          onFire={onFireExecutive}
        />
      )}

      {activeTab === 'multiplayer' &&
        (room && room.status !== 'lobby' ? (
          <LiveRoomPanel
            room={room}
            players={players}
            localPlayerId={localPlayerId}
            activeAuction={activeMpAuction}
            onStartContractAuction={onStartMpContractAuction}
            onOfferTakeover={onOfferMpTakeover}
            onOpenAuctionModal={onOpenMpAuctionModal}
            onLeaveRoom={onLeaveRoom}
          />
        ) : (
          <div className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5 text-center">
            <Users
              className="mx-auto h-7 w-7 text-[var(--status-info)]"
              aria-hidden="true"
            />
            <h3 className="mt-2 text-xs font-semibold text-[var(--text-primary)]">
              Đua trực tiếp Multiplayer Realtime
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {room?.status === 'lobby'
                ? `Bạn đang ở sảnh phòng ${room.room_code}.`
                : 'Tạo phòng hoặc nhập mã 6 ký tự để thi đấu 16 quý theo thời gian thực.'}
            </p>
            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{room ? `Mở sảnh ${room.room_code}` : 'Mở phòng chơi'}</span>
            </button>
          </div>
        ))}

      {activeTab === 'log' && <QuarterLog history={history} embedded />}
      </div>
    </aside>
  );
}
