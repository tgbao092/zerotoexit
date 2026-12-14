import { useEffect, useState } from 'react';
import { Briefcase, FileSpreadsheet, Radio, Swords, Users } from 'lucide-react';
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
}: RightInspectorPanelProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('competitors');
  const isRoomActive = Boolean(room && room.status !== 'lobby');

  useEffect(() => {
    if (isRoomActive) {
      setActiveTab('multiplayer');
    }
  }, [isRoomActive]);

  return (
    <aside
      className="flex flex-col overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      aria-label="Bảng theo dõi thị trường và phòng chơi"
    >
      <div
        className="grid grid-cols-2 gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-xs sm:grid-cols-4"
        role="tablist"
        aria-label="Ngăn thông tin phụ"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'competitors'}
          onClick={() => setActiveTab('competitors')}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--status-info)] ${
            activeTab === 'competitors'
              ? 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Swords className="h-3.5 w-3.5 shrink-0 text-[var(--status-warning)]" aria-hidden="true" />
          <span className="truncate">Đối thủ</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'executives'}
          onClick={() => setActiveTab('executives')}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--status-info)] ${
            activeTab === 'executives'
              ? 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Briefcase className="h-3.5 w-3.5 shrink-0 text-[var(--status-positive)]" aria-hidden="true" />
          <span className="truncate">C-Level</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'multiplayer'}
          onClick={() => setActiveTab('multiplayer')}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--status-info)] ${
            activeTab === 'multiplayer'
              ? 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          {isRoomActive ? (
            <Radio
              className="h-3.5 w-3.5 shrink-0 animate-pulse text-[var(--status-info)]"
              aria-hidden="true"
            />
          ) : (
            <Users className="h-3.5 w-3.5 shrink-0 text-[var(--status-info)]" aria-hidden="true" />
          )}
          <span className="truncate">Realtime</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'log'}
          onClick={() => setActiveTab('log')}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--status-info)] ${
            activeTab === 'log'
              ? 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-[var(--status-valuation)]" aria-hidden="true" />
          <span className="truncate">Nhật ký</span>
        </button>
      </div>

      <div className="p-3.5">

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
