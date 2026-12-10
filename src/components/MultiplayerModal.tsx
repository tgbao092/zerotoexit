import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  Users,
  X,
} from 'lucide-react';
import { INDUSTRY_LIST } from '../engine/constants';
import { getMultiplayerRoomSeed } from '../engine/rng';
import type {
  IndustryId,
  MarketSentimentId,
  MultiplayerPlayer,
  MultiplayerRoom,
} from '../engine/types';
import {
  createRoom,
  joinRoom,
  MAX_ROOM_PLAYERS,
  normalizeRoomCode,
  startRoomMatch,
} from '../services/multiplayer';
import { isSupabaseConfigured } from '../services/supabase';
import type { RunProfile } from '../services/telemetry';

interface MultiplayerModalProps {
  playerId: string;
  userId: string | null;
  defaultFounderName?: string;
  initialProfile: RunProfile | null;
  marketSentiment?: MarketSentimentId | null;
  room: MultiplayerRoom | null;
  players: MultiplayerPlayer[];
  onRoomJoined: (
    room: MultiplayerRoom,
    players: MultiplayerPlayer[],
    profile: RunProfile,
  ) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function MultiplayerModal({
  playerId,
  userId,
  defaultFounderName,
  initialProfile,
  marketSentiment = null,
  room,
  players,
  onRoomJoined,
  onLeaveRoom,
  onClose,
}: MultiplayerModalProps) {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [founderName, setFounderName] = useState(
    initialProfile?.founderName ?? defaultFounderName ?? 'Founder',
  );
  const [companyName, setCompanyName] = useState(
    initialProfile?.companyName ?? 'NovaFlow AI',
  );
  const [industry, setIndustry] = useState<IndustryId>(
    initialProfile?.industry ?? 'saas_ai',
  );
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (!room || room.status !== 'lobby')) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, room]);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.room_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const profile: RunProfile = {
      founderName: founderName.trim() || 'Founder',
      companyName: companyName.trim() || 'Startup',
      industry,
    };

    setBusy(true);
    const res =
      tab === 'create'
        ? await createRoom(playerId, userId, profile, marketSentiment)
        : await joinRoom(roomCodeInput, playerId, userId, profile);
    setBusy(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    onRoomJoined(res.data.room, res.data.players, profile);
  };

  const handleStart = async () => {
    if (!room) return;
    setError(null);
    setBusy(true);
    const res = await startRoomMatch(room.id, playerId);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
    }
  };

  const isHost = room?.host_player_id === playerId;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mp-modal-title"
    >
      <div className="my-auto w-full max-w-lg rounded-xl border border-slate-700/80 bg-slate-900 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <Users className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="mp-modal-title"
                className="text-base font-semibold text-zinc-50"
              >
                {room ? 'Sảnh chờ Multiplayer Realtime' : 'Chơi nhiều người'}
              </h2>
              <p className="text-xs text-slate-400">
                {room
                  ? 'Chia sẻ mã phòng 6 ký tự cho đối thủ để cùng đua 16 quý.'
                  : 'Tạo phòng mới hoặc nhập mã 6 ký tự để tham gia.'}
              </p>
            </div>
          </div>

          {(!room || room.status !== 'lobby') && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại Multiplayer"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-zinc-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {!isSupabaseConfigured && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200"
          >
            Chưa cấu hình biến môi trường Supabase (.env). Tính năng phòng chơi
            Realtime cần kết nối Supabase.
          </div>
        )}

        {room ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 p-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Mã phòng
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-2xl font-bold tracking-widest text-emerald-400">
                    {room.room_code}
                  </span>
                  <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-cyan-300">
                    Seed: {(room.seed || getMultiplayerRoomSeed(room.room_code)).slice(0, 12)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Đã copy</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy mã</span>
                  </>
                )}
              </button>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                <span>
                  Thành viên trong sảnh ({players.length}/{MAX_ROOM_PLAYERS})
                </span>
                <span className="text-[11px] text-emerald-400">
                  ● Realtime đang bật
                </span>
              </div>

              <ul
                role="list"
                className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-slate-950/80"
              >
                {players.map((p) => (
                  <li
                    key={p.player_id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-zinc-100">
                        {p.company_name}
                      </span>
                      <span className="text-slate-400">({p.display_name})</span>
                      {p.player_id === room.host_player_id && (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                          <Crown className="h-2.5 w-2.5" />
                          Chủ phòng
                        </span>
                      )}
                      {p.player_id === playerId && (
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                          Bạn
                        </span>
                      )}
                    </div>
                    <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {p.industry}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-400">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onLeaveRoom}
                disabled={busy}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{isHost ? 'Đóng phòng' : 'Rời phòng'}</span>
              </button>

              {room.status !== 'lobby' ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex flex-1 items-center justify-center rounded-lg bg-slate-800 px-4 py-2.5 text-xs font-semibold text-zinc-100 transition-colors hover:bg-slate-700"
                >
                  Đóng
                </button>
              ) : isHost ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStart()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  <span>{busy ? 'Đang bắt đầu...' : 'Bắt đầu ván đấu'}</span>
                </button>
              ) : (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs text-slate-400">
                  Đang chờ chủ phòng bắt đầu...
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 inline-flex w-full rounded-lg border border-slate-800 bg-slate-950 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setTab('create');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  tab === 'create'
                    ? 'bg-slate-800 text-zinc-100'
                    : 'text-slate-400 hover:text-zinc-200'
                }`}
              >
                Tạo phòng mới
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('join');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  tab === 'join'
                    ? 'bg-slate-800 text-zinc-100'
                    : 'text-slate-400 hover:text-zinc-200'
                }`}
              >
                Nhập mã phòng
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {tab === 'join' && (
                <div>
                  <label
                    htmlFor="mp-room-code"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Mã phòng (6 ký tự)
                  </label>
                  <input
                    id="mp-room-code"
                    type="text"
                    maxLength={6}
                    value={roomCodeInput}
                    onChange={(e) =>
                      setRoomCodeInput(normalizeRoomCode(e.target.value))
                    }
                    placeholder="VD: AB12CD"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm uppercase tracking-widest text-emerald-300 placeholder:tracking-normal placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="mp-founder"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Tên Founder
                  </label>
                  <input
                    id="mp-founder"
                    type="text"
                    maxLength={80}
                    value={founderName}
                    onChange={(e) => setFounderName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="mp-company"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Tên Startup
                  </label>
                  <input
                    id="mp-company"
                    type="text"
                    maxLength={80}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="mp-industry"
                  className="block text-xs font-medium text-slate-300"
                >
                  Ngành khởi nghiệp
                </label>
                <select
                  id="mp-industry"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value as IndustryId)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                >
                  {INDUSTRY_LIST.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — {item.badge}
                    </option>
                  ))}
                </select>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy || !isSupabaseConfigured}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                {busy
                  ? 'Đang kết nối...'
                  : tab === 'create'
                    ? 'Tạo phòng & Vào sảnh'
                    : 'Tham gia phòng'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
