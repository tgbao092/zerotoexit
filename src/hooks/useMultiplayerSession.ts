import { useCallback, useEffect, useRef, useState } from 'react';
import { getMultiplayerRoomSeed } from '../engine/rng';
import { applyMultiplayerAuctionOutcome } from '../engine/simulation';
import type {
  GameState,
  MarketSentimentId,
  MultiplayerAuctionState,
  MultiplayerPlayer,
  MultiplayerRoom,
} from '../engine/types';
import {
  fetchRoomPlayers,
  leaveRoom,
  offerMpTakeover,
  placeMpAuctionBid,
  settleMpAuction,
  startMpContractAuction,
  subscribeToRoom,
  syncPlayerProgress,
} from '../services/multiplayer';
import type { RunProfile } from '../services/telemetry';

export interface StartFreshGameOptions {
  seed?: string;
  seedToken?: string | null;
  marketSentiment?: MarketSentimentId | null;
  challengeDate?: string | null;
}

interface UseMultiplayerSessionParams {
  localPlayerId: string;
  playerCash: number;
  runProfile: RunProfile | null;
  startFreshGame: (profile: RunProfile, options?: StartFreshGameOptions) => void;
  setRunProfile: (profile: RunProfile) => void;
  onSyncGuestPlayerId?: (playerId: string) => void;
  closeSetupAndMpModals: () => void;
  setShowMultiplayerModal: (open: boolean) => void;
  updateGame: (updater: (prev: GameState) => GameState) => void;
}

function applySettledMpAuctionToGame(
  prev: GameState,
  auction: MultiplayerAuctionState,
  localPlayerId: string,
): GameState | null {
  if (prev.phase === 'gameover') return null;

  const role =
    auction.leaderPlayerId === localPlayerId
      ? 'winner'
      : auction.type === 'player_takeover' &&
          auction.targetPlayerId === localPlayerId
        ? 'acquired_target'
        : null;
  if (!role) return null;

  try {
    const applied = applyMultiplayerAuctionOutcome(prev, {
      role,
      amount: auction.currentBid,
      title: auction.title,
      type: auction.type,
    });
    if (applied === prev) return null;
    return {
      ...applied,
      replayLog: [
        ...applied.replayLog,
        { type: 'mp_auction_outcome', auctionId: auction.auctionId },
      ],
    };
  } catch {
    return null;
  }
}

/**
 * Manages multiplayer room subscription, player roster sync, and realtime auctions.
 */
export function useMultiplayerSession({
  localPlayerId,
  playerCash,
  runProfile,
  startFreshGame,
  setRunProfile,
  onSyncGuestPlayerId,
  closeSetupAndMpModals,
  setShowMultiplayerModal,
  updateGame,
}: UseMultiplayerSessionParams) {
  const [mpRoom, setMpRoom] = useState<MultiplayerRoom | null>(null);
  const [mpPlayers, setMpPlayers] = useState<MultiplayerPlayer[]>([]);
  const [activeMpAuction, setActiveMpAuction] =
    useState<MultiplayerAuctionState | null>(null);
  const [showMpAuctionModal, setShowMpAuctionModal] = useState(false);

  const settledMpAuctionIdsRef = useRef<Set<string>>(new Set());
  const mpStartedRef = useRef<boolean>(false);
  const mpActionBusyRef = useRef<boolean>(false);
  const runProfileRef = useRef<RunProfile | null>(runProfile);

  useEffect(() => {
    runProfileRef.current = runProfile;
  }, [runProfile]);

  const syncAndReconcileProgress = useCallback(
    async (roomId: string, nextState: GameState) => {
      if (nextState.replayLog.length === 0) return;
      const res = await syncPlayerProgress(roomId, localPlayerId, nextState);
      if (res.ok) {
        if (res.data.roomStatus === 'finished') {
          setMpRoom((prev) =>
            prev && prev.id === roomId ? { ...prev, status: 'finished' } : prev,
          );
          setShowMpAuctionModal(false);
        }
        return;
      }

      if (res.reason === 'conflict') {
        if (res.roomStatus === 'finished') {
          setMpRoom((prev) =>
            prev && prev.id === roomId ? { ...prev, status: 'finished' } : prev,
          );
          setShowMpAuctionModal(false);
        }
        const refreshed = await fetchRoomPlayers(roomId);
        if (refreshed.ok) {
          setMpPlayers(refreshed.data);
        }
      }
    },
    [localPlayerId],
  );

  useEffect(() => {
    if (!mpRoom) return;
    const unsubscribe = subscribeToRoom(mpRoom.id, {
      onRoomUpdate: (updated) => {
        setMpRoom(updated);
        if (updated.status === 'finished') {
          setShowMpAuctionModal(false);
        }
        if (updated.status === 'playing' && !mpStartedRef.current) {
          mpStartedRef.current = true;
          closeSetupAndMpModals();
          if (runProfileRef.current) {
            startFreshGame(runProfileRef.current, {
              seed: updated.seed || getMultiplayerRoomSeed(updated.room_code),
              marketSentiment: updated.market_sentiment ?? null,
            });
          }
        }
      },
      onRoomDeleted: () => {
        mpStartedRef.current = false;
        setMpRoom(null);
        setMpPlayers([]);
        setShowMultiplayerModal(false);
      },
      onPlayersChange: (players) => {
        setMpPlayers(players);
      },
      onAuctionUpdate: (incoming) => {
        setActiveMpAuction(incoming);
        if (incoming.status === 'open') {
          setShowMpAuctionModal(true);
        } else if (
          incoming.status === 'settled' &&
          !settledMpAuctionIdsRef.current.has(incoming.auctionId)
        ) {
          settledMpAuctionIdsRef.current.add(incoming.auctionId);
          updateGame((prev) => {
            const next = applySettledMpAuctionToGame(
              prev,
              incoming,
              localPlayerId,
            );
            if (!next) return prev;
            void syncAndReconcileProgress(mpRoom.id, next);
            return next;
          });
        }
      },
    });
    return unsubscribe;
  }, [
    closeSetupAndMpModals,
    localPlayerId,
    mpRoom?.id,
    setShowMultiplayerModal,
    startFreshGame,
    syncAndReconcileProgress,
    updateGame,
  ]);

  const syncProgressIfPlaying = useCallback(
    (nextState: GameState) => {
      if (mpRoom && mpRoom.status === 'playing') {
        void syncAndReconcileProgress(mpRoom.id, nextState);
      }
    },
    [mpRoom, syncAndReconcileProgress],
  );

  const handleRoomJoined = useCallback(
    (
      room: MultiplayerRoom,
      players: MultiplayerPlayer[],
      profile: RunProfile,
      assignedPlayerId?: string,
    ) => {
      if (assignedPlayerId) {
        onSyncGuestPlayerId?.(assignedPlayerId);
      }
      mpStartedRef.current = room.status === 'playing';
      setRunProfile(profile);
      setMpRoom(room);
      setMpPlayers(players);
    },
    [onSyncGuestPlayerId, setRunProfile],
  );

  const handleLeaveRoom = useCallback(() => {
    const activeRoom = mpRoom;
    mpStartedRef.current = false;
    setMpRoom(null);
    setMpPlayers([]);
    setActiveMpAuction(null);
    setShowMpAuctionModal(false);
    setShowMultiplayerModal(false);
    if (activeRoom) {
      void leaveRoom(activeRoom, localPlayerId);
    }
  }, [localPlayerId, mpRoom, setShowMultiplayerModal]);

  const handleStartMpContractAuction = useCallback(async () => {
    if (!mpRoom || mpRoom.status !== 'playing' || mpActionBusyRef.current) return;
    mpActionBusyRef.current = true;
    try {
      const res = await startMpContractAuction(mpRoom.id);
      if (res.ok) {
        setActiveMpAuction(res.data);
        setShowMpAuctionModal(true);
      }
    } finally {
      mpActionBusyRef.current = false;
    }
  }, [mpRoom]);

  const handleOfferMpTakeover = useCallback(
    async (target: MultiplayerPlayer) => {
      if (!mpRoom || mpRoom.status !== 'playing' || mpActionBusyRef.current) return;
      const offerPrice = Math.max(80_000, Math.round(target.valuation * 1.1));
      if (playerCash < offerPrice) return;
      mpActionBusyRef.current = true;
      try {
        const res = await offerMpTakeover(mpRoom.id, target.player_id);
        if (res.ok) {
          setActiveMpAuction(res.data);
          setShowMpAuctionModal(true);
        }
      } finally {
        mpActionBusyRef.current = false;
      }
    },
    [mpRoom, playerCash],
  );

  const handleMpAuctionBid = useCallback(
    async (amount: number) => {
      if (!mpRoom || !activeMpAuction || mpActionBusyRef.current) return;
      mpActionBusyRef.current = true;
      try {
        const res = await placeMpAuctionBid(
          mpRoom.id,
          activeMpAuction.auctionId,
          amount,
        );
        if (res.ok) {
          setActiveMpAuction(res.data);
        }
      } finally {
        mpActionBusyRef.current = false;
      }
    },
    [activeMpAuction, mpRoom],
  );

  const handleSettleMpAuction = useCallback(
    async (status: 'settled' | 'rejected') => {
      if (!mpRoom || !activeMpAuction || mpActionBusyRef.current) return;
      mpActionBusyRef.current = true;
      try {
        const res = await settleMpAuction(
          mpRoom.id,
          activeMpAuction.auctionId,
          status,
        );
        if (!res.ok) return;

        const settled = res.data;
        setActiveMpAuction(settled);
        if (
          settled.status === 'settled' &&
          !settledMpAuctionIdsRef.current.has(settled.auctionId)
        ) {
          settledMpAuctionIdsRef.current.add(settled.auctionId);
          updateGame((prev) => {
            const next = applySettledMpAuctionToGame(
              prev,
              settled,
              localPlayerId,
            );
            if (!next) return prev;
            void syncAndReconcileProgress(mpRoom.id, next);
            return next;
          });
        }
        setShowMpAuctionModal(false);
      } finally {
        mpActionBusyRef.current = false;
      }
    },
    [activeMpAuction, localPlayerId, mpRoom, syncAndReconcileProgress, updateGame],
  );

  return {
    mpRoom,
    mpPlayers,
    activeMpAuction,
    showMpAuctionModal,
    setShowMpAuctionModal,
    syncProgressIfPlaying,
    handleRoomJoined,
    handleLeaveRoom,
    handleStartMpContractAuction,
    handleOfferMpTakeover,
    handleMpAuctionBid,
    handleSettleMpAuction,
  };
}
