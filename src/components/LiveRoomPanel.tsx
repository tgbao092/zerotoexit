import { Gavel, LogOut, Radio, Trophy } from 'lucide-react';
import { getMultiplayerRoomSeed } from '../engine/rng';
import { formatCurrency } from '../engine/simulation';
import type {
  MultiplayerAuctionState,
  MultiplayerPlayer,
  MultiplayerRoom,
} from '../engine/types';
import { sortRoomPlayers } from '../services/multiplayer';

interface LiveRoomPanelProps {
  room: MultiplayerRoom;
  players: MultiplayerPlayer[];
  localPlayerId: string;
  activeAuction?: MultiplayerAuctionState | null;
  onStartContractAuction?: () => void;
  onOfferTakeover?: (targetPlayer: MultiplayerPlayer) => void;
  onOpenAuctionModal?: () => void;
  onLeaveRoom: () => void;
}

function getStatusBadge(player: MultiplayerPlayer) {
  if (!player.is_finished) {
    return {
      label: 'Đang đua',
      cls: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300',
    };
  }
  switch (player.ending_status) {
    case 'ipo':
      return {
        label: 'IPO',
        cls: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300',
      };
    case 'acquired':
      return {
        label: 'M&A',
        cls: 'border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-300',
      };
    case 'sme':
      return {
        label: 'SME',
        cls: 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
      };
    case 'bankrupt':
      return {
        label: 'Phá sản',
        cls: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300',
      };
    case 'burnout':
      return {
        label: 'Kiệt sức',
        cls: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300',
      };
    default:
      return {
        label: 'Hoàn tất',
        cls: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
      };
  }
}

export function LiveRoomPanel({
  room,
  players,
  localPlayerId,
  activeAuction,
  onStartContractAuction,
  onOfferTakeover,
  onOpenAuctionModal,
  onLeaveRoom,
}: LiveRoomPanelProps) {
  const sorted = sortRoomPlayers(players);
  const isFinished = room.status === 'finished';
  const winner = isFinished && sorted.length > 0 ? sorted[0] : null;

  return (
    <section
      className="rounded-xl border border-sky-200 bg-[var(--bg-surface)] p-4 shadow-xs dark:border-sky-500/30 dark:shadow-none"
      aria-label="Bảng xếp hạng trực tiếp trong phòng Multiplayer"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 font-mono text-xs font-semibold text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300">
            <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
            Phòng {room.room_code}
          </span>
          <span className="rounded border border-cyan-200 bg-cyan-50 px-2 py-0.5 font-mono text-[10px] font-medium text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300">
            Seed: {(room.seed || getMultiplayerRoomSeed(room.room_code)).slice(0, 12)}
          </span>
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            {isFinished
              ? 'Trận đấu đã kết thúc'
              : `Đua trực tiếp (${sorted.length} startup)`}
          </span>
          {winner && (
            <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
              <Trophy className="h-3 w-3" aria-hidden="true" />
              <span className="tabular-nums">
                Quán quân: {winner.company_name} ({formatCurrency(winner.valuation)})
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isFinished && onStartContractAuction && (
            <button
              type="button"
              onClick={onStartContractAuction}
              className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <Gavel className="h-3 w-3" aria-hidden="true" />
              <span>Đấu giá gói thầu</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <LogOut className="h-3 w-3" aria-hidden="true" />
            <span>Rời phòng</span>
          </button>
        </div>
      </div>

      {activeAuction && activeAuction.status === 'open' && onOpenAuctionModal && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs dark:border-amber-500/40 dark:bg-amber-500/10">
          <div className="text-amber-900 dark:text-amber-200">
            <span className="font-semibold">{activeAuction.title}</span> · Giá:{' '}
            <strong className="font-mono tabular-nums">
              {formatCurrency(activeAuction.currentBid)}
            </strong>{' '}
            ({activeAuction.leaderName})
          </div>
          <button
            type="button"
            onClick={onOpenAuctionModal}
            className="rounded border border-amber-400 bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-200 dark:border-amber-400/50 dark:bg-amber-500/20 dark:text-amber-100"
          >
            Mở phiên đấu giá
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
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
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {sorted.map((p, idx) => {
              const isLocal = p.player_id === localPlayerId;
              const badge = getStatusBadge(p);
              return (
                <tr
                  key={p.player_id}
                  className={isLocal ? 'bg-emerald-50/70 dark:bg-emerald-500/5' : undefined}
                >
                  <td className="font-mono tabular-nums py-2 pr-3 font-semibold text-[var(--text-muted)]">
                    {idx + 1}
                  </td>
                  <td className="py-2 pr-3">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {p.company_name}
                    </span>{' '}
                    <span className="text-[var(--text-secondary)]">({p.display_name})</span>
                    {isLocal && (
                      <span className="ml-1.5 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                        Bạn
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-[var(--text-secondary)]">{p.industry}</td>
                  <td className="font-mono tabular-nums py-2 pr-3 text-right text-[var(--text-secondary)]">
                    Q{p.quarter}/{room.max_quarters}
                  </td>
                  <td className="font-mono tabular-nums py-2 pr-3 text-right text-sky-600 dark:text-sky-400">
                    {formatCurrency(p.revenue)}
                  </td>
                  <td className="font-mono tabular-nums py-2 pr-3 text-right font-semibold text-cyan-700 dark:text-cyan-300">
                    {formatCurrency(p.valuation)}
                  </td>
                  <td className="py-2 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      {!isLocal && !p.is_finished && !isFinished && onOfferTakeover && (
                        <button
                          type="button"
                          onClick={() => onOfferTakeover(p)}
                          className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                        >
                          Chào mua
                        </button>
                      )}
                    </div>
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
