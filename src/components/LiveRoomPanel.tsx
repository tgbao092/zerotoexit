import { LogOut, Radio, Trophy } from 'lucide-react';
import { getMultiplayerRoomSeed } from '../engine/rng';
import { formatCurrency } from '../engine/simulation';
import type { MultiplayerPlayer, MultiplayerRoom } from '../engine/types';
import { sortRoomPlayers } from '../services/multiplayer';

interface LiveRoomPanelProps {
  room: MultiplayerRoom;
  players: MultiplayerPlayer[];
  localPlayerId: string;
  onLeaveRoom: () => void;
}

function getStatusBadge(player: MultiplayerPlayer) {
  if (!player.is_finished) {
    return {
      label: 'Đang đua',
      cls: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    };
  }
  switch (player.ending_status) {
    case 'ipo':
      return {
        label: 'IPO',
        cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
      };
    case 'acquired':
      return {
        label: 'M&A',
        cls: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
      };
    case 'sme':
      return {
        label: 'SME',
        cls: 'border-slate-600 bg-slate-800 text-slate-200',
      };
    case 'bankrupt':
      return {
        label: 'Phá sản',
        cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
      };
    case 'burnout':
      return {
        label: 'Kiệt sức',
        cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
      };
    default:
      return {
        label: 'Hoàn tất',
        cls: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
      };
  }
}

export function LiveRoomPanel({
  room,
  players,
  localPlayerId,
  onLeaveRoom,
}: LiveRoomPanelProps) {
  const sorted = sortRoomPlayers(players);
  const isFinished = room.status === 'finished';
  const winner = isFinished && sorted.length > 0 ? sorted[0] : null;

  return (
    <section
      className="rounded-xl border border-sky-500/30 bg-slate-900/80 p-4"
      aria-label="Bảng xếp hạng trực tiếp trong phòng Multiplayer"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-sky-300">
            <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
            Phòng {room.room_code}
          </span>
          <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-cyan-300">
            Seed: {(room.seed || getMultiplayerRoomSeed(room.room_code)).slice(0, 12)}
          </span>
          <span className="text-xs font-semibold text-zinc-100">
            {isFinished
              ? 'Trận đấu đã kết thúc'
              : `Đua trực tiếp (${sorted.length} startup)`}
          </span>
          {winner && (
            <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">
              <Trophy className="h-3 w-3" aria-hidden="true" />
              Quán quân: {winner.company_name} ({formatCurrency(winner.valuation)})
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onLeaveRoom}
          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-zinc-100"
        >
          <LogOut className="h-3 w-3" aria-hidden="true" />
          <span>Rời phòng</span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
              <th scope="col" className="py-2 pr-3 font-medium">
                #
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Startup / Founder
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Ngành
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Quý
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Doanh thu
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Định giá
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Trạng thái
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {sorted.map((p, idx) => {
              const isLocal = p.player_id === localPlayerId;
              const badge = getStatusBadge(p);
              return (
                <tr
                  key={p.player_id}
                  className={isLocal ? 'bg-emerald-500/5' : undefined}
                >
                  <td className="font-mono tabular-nums py-2 pr-3 font-semibold text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-2 pr-3">
                    <span className="font-semibold text-zinc-100">
                      {p.company_name}
                    </span>{' '}
                    <span className="text-slate-400">({p.display_name})</span>
                    {isLocal && (
                      <span className="ml-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300">
                        Bạn
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-slate-300">{p.industry}</td>
                  <td className="font-mono tabular-nums py-2 pr-3 text-right text-slate-300">
                    Q{p.quarter}/{room.max_quarters}
                  </td>
                  <td className="font-mono tabular-nums py-2 pr-3 text-right text-sky-400">
                    {formatCurrency(p.revenue)}
                  </td>
                  <td className="font-mono tabular-nums py-2 pr-3 text-right font-semibold text-cyan-300">
                    {formatCurrency(p.valuation)}
                  </td>
                  <td className="py-2 text-right">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
