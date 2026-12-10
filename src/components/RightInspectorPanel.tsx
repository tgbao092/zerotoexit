import { useEffect, useState } from 'react';
import { Briefcase, FileSpreadsheet, Radio, Swords, Users } from 'lucide-react';
import type {
  Competitor,
  DepartmentHeadcount,
  DepartmentId,
  Executive,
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
      className="flex flex-col rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5"
      aria-label="Bảng theo dõi thị trường, phòng chơi và nhật ký"
    >
      <div
        className="mb-3 grid grid-cols-4 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1 text-[11px]"
        role="tablist"
        aria-label="Ngăn thông tin phụ"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'competitors'}
          onClick={() => setActiveTab('competitors')}
          className={`inline-flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 font-medium transition-colors ${
            activeTab === 'competitors'
              ? 'bg-slate-800 text-zinc-100'
              : 'text-slate-400 hover:text-zinc-200'
          }`}
        >
          <Swords className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
          <span className="truncate">Đối thủ</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'executives'}
          onClick={() => setActiveTab('executives')}
          className={`inline-flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 font-medium transition-colors ${
            activeTab === 'executives'
              ? 'bg-slate-800 text-zinc-100'
              : 'text-slate-400 hover:text-zinc-200'
          }`}
        >
          <Briefcase className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" />
          <span className="truncate">C-Level</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'multiplayer'}
          onClick={() => setActiveTab('multiplayer')}
          className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 font-medium transition-colors ${
            activeTab === 'multiplayer'
              ? 'bg-slate-800 text-zinc-100'
              : 'text-slate-400 hover:text-zinc-200'
          }`}
        >
          {isRoomActive ? (
            <Radio
              className="h-3 w-3 shrink-0 animate-pulse text-sky-400"
              aria-hidden="true"
            />
          ) : (
            <Users className="h-3 w-3 shrink-0 text-sky-400" aria-hidden="true" />
          )}
          <span className="truncate">Realtime</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'log'}
          onClick={() => setActiveTab('log')}
          className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 font-medium transition-colors ${
            activeTab === 'log'
              ? 'bg-slate-800 text-zinc-100'
              : 'text-slate-400 hover:text-zinc-200'
          }`}
        >
          <FileSpreadsheet
            className="h-3 w-3 shrink-0 text-emerald-400"
            aria-hidden="true"
          />
          <span className="truncate">Nhật ký</span>
        </button>
      </div>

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
            onLeaveRoom={onLeaveRoom}
          />
        ) : (
          <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/70 p-5 text-center">
            <Users
              className="mx-auto h-7 w-7 text-sky-400"
              aria-hidden="true"
            />
            <h3 className="mt-2 text-xs font-semibold text-zinc-100">
              Đua trực tiếp Multiplayer Realtime
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {room?.status === 'lobby'
                ? `Bạn đang ở sảnh phòng ${room.room_code}.`
                : 'Tạo phòng hoặc nhập mã 6 ký tự để thi đấu 16 quý theo thời gian thực.'}
            </p>
            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{room ? `Mở sảnh ${room.room_code}` : 'Mở phòng chơi'}</span>
            </button>
          </div>
        ))}

      {activeTab === 'log' && <QuarterLog history={history} embedded />}
    </aside>
  );
}
