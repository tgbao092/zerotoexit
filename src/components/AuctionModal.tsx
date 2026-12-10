import { useEffect, useRef } from 'react';
import {
  Building2,
  CheckCircle2,
  Gavel,
  Radio,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { COMPETITOR_PERSONALITY_CONFIG } from '../engine/constants';
import { formatCurrency } from '../engine/simulation';
import type { MarketEvent, MultiplayerAuctionState } from '../engine/types';

interface AiAuctionProps {
  mode: 'ai';
  quarter: number;
  event: MarketEvent;
  playerCash: number;
  onSelectChoice: (choiceId: string) => void;
}

interface MpAuctionProps {
  mode: 'multiplayer';
  mpAuction: MultiplayerAuctionState;
  localPlayerId: string;
  playerCash: number;
  onBid: (amount: number) => void;
  onAcceptTakeover: () => void;
  onRejectOrClose: () => void;
  onSettle: () => void;
  onClose: () => void;
}

type AuctionModalProps = AiAuctionProps | MpAuctionProps;

export function AuctionModal(props: AuctionModalProps) {
  const firstActionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstActionRef.current?.focus();
  }, []);

  if (props.mode === 'ai') {
    const { quarter, event, playerCash, onSelectChoice } = props;
    const auction = event.auction!;
    const isTakeover = auction.type === 'hostile_takeover';

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auction-modal-title"
      >
        <div className="my-auto w-full max-w-2xl rounded-xl border border-amber-300 bg-[var(--bg-surface)] p-5 shadow-xl dark:border-amber-400/50 dark:shadow-[0_0_32px_rgba(245,158,11,0.16)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200">
              {isTakeover ? (
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isTakeover
                  ? `Chào mua Thâu tóm · Quý ${quarter}`
                  : `Sàn Đấu giá M&A / Gói thầu · Quý ${quarter}`}
              </span>
            </span>
            <span className="font-mono tabular-nums text-xs text-[var(--text-secondary)]">
              Tiền mặt khả dụng:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {formatCurrency(playerCash)}
              </strong>
            </span>
          </div>

          <h2
            id="auction-modal-title"
            className="mt-3 text-lg font-semibold text-[var(--text-primary)]"
          >
            {event.title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            {event.description}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mục tiêu đấu giá</span>
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                {auction.targetName}
              </div>
              <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {auction.targetSummary}
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                {isTakeover ? 'Giá chào mua' : 'Giá khởi điểm'}
              </div>
              <div className="mt-0.5 font-mono tabular-nums text-base font-bold text-amber-700 dark:text-amber-300">
                {formatCurrency(
                  isTakeover ? auction.targetValuation : auction.startingPrice,
                )}
              </div>
            </div>
          </div>

          {auction.participants.length > 0 && (
            <div className="mt-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đối thủ AI tham gia định giá</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {auction.participants.map((p) => {
                  const pCfg = COMPETITOR_PERSONALITY_CONFIG[p.personality];
                  return (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] text-[var(--text-primary)]"
                    >
                      <span className="font-semibold">{p.name}</span>
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                        {pCfg.label}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-5 space-y-2.5">
            {event.choices.map((choice, idx) => {
              const requiredCash = choice.effect.auctionAction?.bidAmount ?? 0;
              const isBidChoice =
                choice.effect.auctionAction?.mode === 'bid' ||
                choice.effect.auctionAction?.mode === 'counter_bid';
              const cannotAfford = isBidChoice && playerCash < requiredCash;

              return (
                <button
                  key={choice.id}
                  ref={idx === 0 ? firstActionRef : undefined}
                  type="button"
                  disabled={cannotAfford}
                  onClick={() => onSelectChoice(choice.id)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-left transition-colors hover:border-amber-500/60 hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {choice.label}
                    </span>
                    {cannotAfford && (
                      <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300">
                        Không đủ tiền mặt
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {choice.description}
                  </p>
                  <div className="mt-2 inline-block rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-sky-700 dark:text-sky-300">
                    {choice.impactHint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Multiplayer Realtime Auction Mode
  const {
    mpAuction,
    localPlayerId,
    playerCash,
    onBid,
    onAcceptTakeover,
    onRejectOrClose,
    onSettle,
    onClose,
  } = props;
  const isOpen = mpAuction.status === 'open';
  const isTarget = mpAuction.targetPlayerId === localPlayerId;
  const isLeader = mpAuction.leaderPlayerId === localPlayerId;
  const isInitiator = mpAuction.initiatorPlayerId === localPlayerId;
  const bidStep15 = Math.round(mpAuction.currentBid * 1.15);
  const bidStep30 = Math.round(mpAuction.currentBid * 1.3);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mp-auction-modal-title"
    >
      <div className="my-auto w-full max-w-xl rounded-xl border border-sky-300 bg-[var(--bg-surface)] p-5 shadow-xl dark:border-sky-500/45 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-300">
            <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
            <span>Đấu giá Realtime · Phòng Multiplayer</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng đấu giá"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="mp-auction-modal-title"
          className="mt-3 text-lg font-semibold text-[var(--text-primary)]"
        >
          {mpAuction.title}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
          {mpAuction.description}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Giá dẫn đầu hiện tại
            </div>
            <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-amber-700 dark:text-amber-300">
              {formatCurrency(mpAuction.currentBid)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Dẫn đầu: <strong>{mpAuction.leaderName}</strong>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Trạng thái &amp; Phần thưởng
            </div>
            <div className="mt-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {isOpen
                ? 'Đang mở đặt giá'
                : mpAuction.status === 'settled'
                  ? 'Đã chốt giao dịch'
                  : 'Đã từ chối / Hủy'}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {mpAuction.rewardSummary}
            </div>
          </div>
        </div>

        <div className="mt-3 max-h-36 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Diễn biến đặt giá
          </div>
          <ul className="space-y-1 text-xs">
            {mpAuction.bids
              .slice()
              .reverse()
              .map((b, i) => (
                <li
                  key={`${b.playerId}-${b.timestamp}-${i}`}
                  className="flex items-center justify-between text-[var(--text-secondary)]"
                >
                  <span>
                    <strong className="text-[var(--text-primary)]">
                      {b.companyName}
                    </strong>{' '}
                    ({b.action})
                  </span>
                  <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
                    {formatCurrency(b.amount)}
                  </span>
                </li>
              ))}
          </ul>
        </div>

        {isOpen ? (
          <div className="mt-4 space-y-2.5">
            {mpAuction.type === 'player_takeover' && isTarget ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  ref={firstActionRef}
                  type="button"
                  onClick={onAcceptTakeover}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-amber-500 dark:bg-amber-500 dark:text-slate-950"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Chấp nhận bán ({formatCurrency(mpAuction.currentBid)})</span>
                </button>
                <button
                  type="button"
                  onClick={onRejectOrClose}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  Từ chối chào mua
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  ref={firstActionRef}
                  type="button"
                  disabled={isLeader || playerCash < bidStep15}
                  onClick={() => onBid(bidStep15)}
                  className="rounded-lg border border-sky-300 bg-sky-50 px-3 py-2.5 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200"
                >
                  Đặt giá +15% ({formatCurrency(bidStep15)})
                </button>
                <button
                  type="button"
                  disabled={isLeader || playerCash < bidStep30}
                  onClick={() => onBid(bidStep30)}
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                >
                  Đặt giá +30% ({formatCurrency(bidStep30)})
                </button>
              </div>
            )}

            {mpAuction.type === 'strategic_contract' &&
              (isInitiator || isLeader) && (
                <button
                  type="button"
                  onClick={onSettle}
                  className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
                >
                  Chốt phiên đấu giá cho {mpAuction.leaderName} (
                  {formatCurrency(mpAuction.currentBid)})
                </button>
              )}
          </div>
        ) : (
          <button
            ref={firstActionRef}
            type="button"
            onClick={onClose}
            className="mt-4 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)]"
          >
            Đóng
          </button>
        )}
      </div>
    </div>
  );
}
