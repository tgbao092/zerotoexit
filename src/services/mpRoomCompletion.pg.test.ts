import { randomBytes, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase/migrations');
const MIGRATION_008_PATH = path.join(
  MIGRATIONS_DIR,
  '008_multiplayer_room_finish_lock.sql',
);
const TEST_DB_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;

describe('Migration 008: mp_commit_progress contract', () => {
  const sql = readFileSync(MIGRATION_008_PATH, 'utf8');
  const lower = sql.toLowerCase();

  it('replaces public.mp_commit_progress with FOR UPDATE on finish and FOR SHARE on normal sync', () => {
    expect(lower).toContain('create or replace function public.mp_commit_progress(');
    expect(lower).toMatch(/if\s+v_is_finished\s+then[\s\S]*?from\s+public\.multiplayer_rooms[\s\S]*?for\s+update;/);
    expect(lower).toMatch(/else[\s\S]*?from\s+public\.multiplayer_rooms[\s\S]*?for\s+share;/);
  });

  it('locks room before player, rechecks room status, and closes open auctions atomically', () => {
    const roomLockIdx = lower.indexOf('from public.multiplayer_rooms');
    const recheckIdx = lower.indexOf("if v_room.status <> 'playing'");
    const playerLockIdx = lower.indexOf('from public.multiplayer_players');
    const closeAuctionIdx = lower.indexOf('update public.multiplayer_auctions');

    expect(roomLockIdx).toBeGreaterThan(-1);
    expect(recheckIdx).toBeGreaterThan(roomLockIdx);
    expect(playerLockIdx).toBeGreaterThan(recheckIdx);
    expect(closeAuctionIdx).toBeGreaterThan(playerLockIdx);

    expect(lower).toContain("set status = 'finished'");
    expect(lower).toContain("set status = 'rejected'");
    expect(lower).toContain('revoke all on function public.mp_commit_progress(');
    expect(lower).toContain('grant execute on function public.mp_commit_progress(');
    expect(lower).toContain('to service_role;');
  });

  it('skips bootstrap/migrations when schema is already ready and guards restricted auth/role DDL on fresh DBs', async () => {
    const readyQuery = vi.fn().mockResolvedValueOnce({ rows: [{ ready: true }] });
    await bootstrapAndApplyMigrations({ query: readyQuery } as unknown as Pick<Client, 'query'>);
    expect(readyQuery).toHaveBeenCalledTimes(1);

    const migrationFiles = readdirSync(MIGRATIONS_DIR).filter((file) =>
      /^\d+_.*\.sql$/.test(file),
    );
    const freshQuery = vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ ready: false }] })
      .mockResolvedValue({ rows: [] });
    await bootstrapAndApplyMigrations({ query: freshQuery } as unknown as Pick<Client, 'query'>);

    expect(freshQuery).toHaveBeenCalledTimes(2 + migrationFiles.length);
    const bootstrapSql = String(freshQuery.mock.calls[1][0]);
    expect(bootstrapSql).not.toContain("to_regclass('auth.users')");
    expect(bootstrapSql).not.toContain("to_regproc('auth.uid()')");
    expect(bootstrapSql).toContain('EXCEPTION WHEN insufficient_privilege THEN NULL');
  });
});

interface RpcResult {
  ok: boolean;
  code?: string;
  room_status?: string;
  player?: {
    player_id: string;
    is_finished: boolean;
    progress_revision: number;
  };
  auction?: {
    id: string;
    status: string;
  };
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

async function openTestClient(): Promise<{ client: Client; pid: number }> {
  const client = new Client({ connectionString: TEST_DB_URL });
  await client.connect();
  await client.query("SET lock_timeout = '8s'; SET statement_timeout = '15s';");
  const { rows } = await client.query<{ pid: number }>(
    'SELECT pg_backend_pid() AS pid',
  );
  return { client, pid: rows[0].pid };
}

async function closeClientSafely(client: Client | undefined): Promise<void> {
  if (!client) return;
  try {
    await client.query('ROLLBACK');
  } catch {
    // Ignore rollback errors if no transaction is active or connection is closed.
  }
  try {
    await client.end();
  } catch {
    // Ignore end errors on cleanup.
  }
}

async function waitUntilBlocked(
  observer: Client,
  blockedPid: number,
  timeoutMs = 5000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { rows } = await observer.query<{ wait_event_type: string | null }>(
      'SELECT wait_event_type FROM pg_stat_activity WHERE pid = $1',
      [blockedPid],
    );
    if (rows[0]?.wait_event_type === 'Lock') {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Timed out waiting for pid ${blockedPid} to block on a lock`);
}

async function bootstrapAndApplyMigrations(
  admin: Pick<Client, 'query'>,
): Promise<void> {
  const { rows: readiness } = await admin.query<{ ready: boolean }>(`
    SELECT (
      to_regclass('public.multiplayer_rooms') IS NOT NULL
      AND to_regclass('public.multiplayer_players') IS NOT NULL
      AND to_regclass('public.multiplayer_auctions') IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'mp_settle_auction'
      )
      AND EXISTS (
        SELECT 1
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'mp_commit_progress'
          AND lower(pg_get_functiondef(p.oid)) LIKE '%for update%'
          AND lower(pg_get_functiondef(p.oid)) LIKE '%for share%'
      )
    ) AS ready
  `);
  if (readiness[0]?.ready) {
    return;
  }

  await admin.query(`
    DO $$
    BEGIN
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
          CREATE ROLE anon NOLOGIN;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          CREATE ROLE authenticated NOLOGIN;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
          CREATE ROLE service_role NOLOGIN;
        END IF;
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;

      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
          CREATE SCHEMA auth;
        END IF;
        IF NOT EXISTS (
          SELECT 1
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'auth' AND c.relname = 'users'
        ) THEN
          CREATE TABLE auth.users (id uuid PRIMARY KEY);
        END IF;
        IF NOT EXISTS (
          SELECT 1
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'auth' AND p.proname = 'uid'
        ) THEN
          CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
        END IF;
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;

      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
          CREATE PUBLICATION supabase_realtime;
        END IF;
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;
    END $$;
  `);

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((file) => /^\d+_.*\.sql$/.test(file))
    .sort();
  for (const file of files) {
    const sql = readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await admin.query(sql);
  }
}

interface RoomFixtureOptions {
  players: Array<{ playerId: string; isFinished?: boolean; cash?: number }>;
  openAuction?: {
    auctionId?: string;
    leaderPlayerId: string;
    currentBid?: number;
  };
}

async function createRoomFixture(
  client: Client,
  opts: RoomFixtureOptions,
): Promise<{ roomId: string; auctionId: string | null }> {
  const roomId = randomUUID();
  const roomCode = makeRoomCode();
  const hostPlayerId = opts.players[0].playerId;

  await client.query(
    `INSERT INTO public.multiplayer_rooms (
       id, room_code, host_player_id, host_name, status, max_quarters, seed
     ) VALUES ($1, $2, $3, 'Host', 'playing', 16, 'TEST-SEED')`,
    [roomId, roomCode, hostPlayerId],
  );

  for (const player of opts.players) {
    await client.query(
      `INSERT INTO public.multiplayer_players (
         room_id, player_id, display_name, company_name, industry, industry_id,
         quarter, cash, revenue, valuation, equity, ending_status, is_finished,
         progress_revision, replay_log
       ) VALUES (
         $1, $2, $2, $2, 'SaaS / AI', 'saas_ai',
         1, $3, 10000, 300000, 100, $4, $5,
         0, '[]'::jsonb
       )`,
      [
        roomId,
        player.playerId,
        player.cash ?? 500_000,
        player.isFinished ? 'sme' : null,
        Boolean(player.isFinished),
      ],
    );
  }

  let auctionId: string | null = null;
  if (opts.openAuction) {
    auctionId = opts.openAuction.auctionId ?? `auc_${randomUUID()}`;
    const bid = opts.openAuction.currentBid ?? 100_000;
    await client.query(
      `INSERT INTO public.multiplayer_auctions (
         id, room_id, type, title, description, target_player_id,
         target_company_name, target_valuation, initiator_player_id, initiator_name,
         starting_price, current_bid, leader_player_id, leader_name,
         status, reward_summary, bids
       ) VALUES (
         $1, $2, 'strategic_contract', 'Contract', 'Desc', NULL,
         'Enterprise', 300000, $3, $3,
         $4, $4, $3, $3,
         'open', '+120 Users', '[]'::jsonb
       )`,
      [auctionId, roomId, opts.openAuction.leaderPlayerId, bid],
    );
  }

  return { roomId, auctionId };
}

async function callCommitProgress(
  client: Client,
  params: {
    roomId: string;
    playerId: string;
    expectedRevision: number;
    replayLog: Array<Record<string, unknown>>;
    isFinished: boolean;
  },
): Promise<RpcResult> {
  const { rows } = await client.query<{ res: RpcResult }>(
    `SELECT public.mp_commit_progress(
       $1::uuid, $2::text, $3::bigint, $4::jsonb,
       16, 250000, 50000, 1200000, 80, $5::text, $6::boolean
     ) AS res`,
    [
      params.roomId,
      params.playerId,
      params.expectedRevision,
      JSON.stringify(params.replayLog),
      params.isFinished ? 'sme' : null,
      params.isFinished,
    ],
  );
  return rows[0].res;
}

async function callSettleAuction(
  client: Client,
  params: {
    roomId: string;
    auctionId: string;
    nextStatus: 'settled' | 'rejected';
    expectedBid: number;
    expectedLeaderId: string;
    actorPlayerId: string;
  },
): Promise<RpcResult> {
  const { rows } = await client.query<{ res: RpcResult }>(
    `SELECT public.mp_settle_auction(
       $1::uuid, $2::text, $3::text, $4::bigint, $5::text, $6::text, '[]'::jsonb
     ) AS res`,
    [
      params.roomId,
      params.auctionId,
      params.nextStatus,
      params.expectedBid,
      params.expectedLeaderId,
      params.actorPlayerId,
    ],
  );
  return rows[0].res;
}

describe.skipIf(!TEST_DB_URL)(
  'PostgreSQL integration: mp_commit_progress room completion race & auction lock order',
  () => {
    let admin: Client;

    beforeAll(async () => {
      admin = new Client({ connectionString: TEST_DB_URL });
      await admin.connect();
      await bootstrapAndApplyMigrations(admin);
    });

    afterAll(async () => {
      await closeClientSafely(admin);
    });

    it('serializes two concurrently finishing players via FOR UPDATE and transitions room to finished', async () => {
      const { roomId } = await createRoomFixture(admin, {
        players: [{ playerId: 'p1' }, { playerId: 'p2' }],
      });
      let connA: { client: Client; pid: number } | undefined;
      let connB: { client: Client; pid: number } | undefined;

      try {
        connA = await openTestClient();
        connB = await openTestClient();
        await connA.client.query('BEGIN');
        const resA = await callCommitProgress(connA.client, {
          roomId,
          playerId: 'p1',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: true,
        });
        expect(resA.ok).toBe(true);
        expect(resA.room_status).toBe('playing');

        await connB.client.query('BEGIN');
        const promiseB = callCommitProgress(connB.client, {
          roomId,
          playerId: 'p2',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: true,
        });

        await waitUntilBlocked(admin, connB.pid);
        await connA.client.query('COMMIT');

        const resB = await promiseB;
        await connB.client.query('COMMIT');

        expect(resB.ok).toBe(true);
        expect(resB.room_status).toBe('finished');

        const { rows: roomRows } = await admin.query<{ status: string }>(
          'SELECT status FROM public.multiplayer_rooms WHERE id = $1',
          [roomId],
        );
        expect(roomRows[0]?.status).toBe('finished');

        const { rows: playerRows } = await admin.query<{
          player_id: string;
          is_finished: boolean;
        }>(
          'SELECT player_id, is_finished FROM public.multiplayer_players WHERE room_id = $1 ORDER BY player_id',
          [roomId],
        );
        expect(playerRows).toEqual([
          { player_id: 'p1', is_finished: true },
          { player_id: 'p2', is_finished: true },
        ]);
      } finally {
        await closeClientSafely(connA?.client);
        await closeClientSafely(connB?.client);
        await admin.query('DELETE FROM public.multiplayer_rooms WHERE id = $1', [roomId]);
      }
    });

    it('closes open auctions in the same transaction when the room completes concurrently', async () => {
      // 1. Staggered lock check: inspect room + auction inside Conn B transaction before Conn B commits
      const staggered = await createRoomFixture(admin, {
        players: [{ playerId: 'p1' }, { playerId: 'p2' }],
        openAuction: { leaderPlayerId: 'p1', currentBid: 100_000 },
      });
      let connA: { client: Client; pid: number } | undefined;
      let connB: { client: Client; pid: number } | undefined;

      try {
        connA = await openTestClient();
        connB = await openTestClient();
        await connA.client.query('BEGIN');
        const resA = await callCommitProgress(connA.client, {
          roomId: staggered.roomId,
          playerId: 'p1',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: true,
        });
        expect(resA.ok).toBe(true);
        expect(resA.room_status).toBe('playing');

        await connB.client.query('BEGIN');
        const promiseB = callCommitProgress(connB.client, {
          roomId: staggered.roomId,
          playerId: 'p2',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: true,
        });

        await waitUntilBlocked(admin, connB.pid);
        await connA.client.query('COMMIT');

        const resB = await promiseB;
        expect(resB.ok).toBe(true);
        expect(resB.room_status).toBe('finished');

        // Verify inside Conn B's uncommitted transaction that both updates occurred together
        const { rows: inTxRoom } = await connB.client.query<{ status: string }>(
          'SELECT status FROM public.multiplayer_rooms WHERE id = $1',
          [staggered.roomId],
        );
        const { rows: inTxAuc } = await connB.client.query<{ status: string }>(
          'SELECT status FROM public.multiplayer_auctions WHERE id = $1',
          [staggered.auctionId],
        );
        expect(inTxRoom[0]?.status).toBe('finished');
        expect(inTxAuc[0]?.status).toBe('rejected');

        await connB.client.query('COMMIT');
      } finally {
        await closeClientSafely(connA?.client);
        await closeClientSafely(connB?.client);
        await admin.query('DELETE FROM public.multiplayer_rooms WHERE id = $1', [
          staggered.roomId,
        ]);
      }

      // 2. Simultaneous Promise.all check across two independent connections
      const concurrent = await createRoomFixture(admin, {
        players: [{ playerId: 'p1' }, { playerId: 'p2' }],
        openAuction: { leaderPlayerId: 'p2', currentBid: 100_000 },
      });
      let c1: { client: Client; pid: number } | undefined;
      let c2: { client: Client; pid: number } | undefined;

      try {
        c1 = await openTestClient();
        c2 = await openTestClient();
        const [r1, r2] = await Promise.all([
          callCommitProgress(c1.client, {
            roomId: concurrent.roomId,
            playerId: 'p1',
            expectedRevision: 0,
            replayLog: [{ type: 'quarter_turn', q: 1 }],
            isFinished: true,
          }),
          callCommitProgress(c2.client, {
            roomId: concurrent.roomId,
            playerId: 'p2',
            expectedRevision: 0,
            replayLog: [{ type: 'quarter_turn', q: 1 }],
            isFinished: true,
          }),
        ]);

        expect(r1.ok).toBe(true);
        expect(r2.ok).toBe(true);
        expect([r1.room_status, r2.room_status].sort()).toEqual([
          'finished',
          'playing',
        ]);

        const { rows: roomRows } = await admin.query<{ status: string }>(
          'SELECT status FROM public.multiplayer_rooms WHERE id = $1',
          [concurrent.roomId],
        );
        const { rows: aucRows } = await admin.query<{ status: string }>(
          'SELECT status FROM public.multiplayer_auctions WHERE id = $1',
          [concurrent.auctionId],
        );
        expect(roomRows[0]?.status).toBe('finished');
        expect(aucRows[0]?.status).toBe('rejected');
      } finally {
        await closeClientSafely(c1?.client);
        await closeClientSafely(c2?.client);
        await admin.query('DELETE FROM public.multiplayer_rooms WHERE id = $1', [
          concurrent.roomId,
        ]);
      }
    });

    it('keeps normal non-finishing syncs concurrent using FOR SHARE', async () => {
      const { roomId } = await createRoomFixture(admin, {
        players: [{ playerId: 'p1' }, { playerId: 'p2' }],
      });
      let connA: { client: Client; pid: number } | undefined;
      let connB: { client: Client; pid: number } | undefined;

      try {
        connA = await openTestClient();
        connB = await openTestClient();
        await connA.client.query('BEGIN');
        const resA = await callCommitProgress(connA.client, {
          roomId,
          playerId: 'p1',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: false,
        });
        expect(resA.ok).toBe(true);

        // Must complete without waiting on Conn A's uncommitted FOR SHARE lock
        const resB = await callCommitProgress(connB.client, {
          roomId,
          playerId: 'p2',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: false,
        });
        expect(resB.ok).toBe(true);
        expect(resB.room_status).toBe('playing');

        await connA.client.query('COMMIT');

        const { rows: players } = await admin.query<{
          player_id: string;
          progress_revision: string | number;
          is_finished: boolean;
        }>(
          'SELECT player_id, progress_revision, is_finished FROM public.multiplayer_players WHERE room_id = $1 ORDER BY player_id',
          [roomId],
        );
        expect(
          players.map((p) => ({
            player_id: p.player_id,
            progress_revision: Number(p.progress_revision),
            is_finished: p.is_finished,
          })),
        ).toEqual([
          { player_id: 'p1', progress_revision: 1, is_finished: false },
          { player_id: 'p2', progress_revision: 1, is_finished: false },
        ]);
      } finally {
        await closeClientSafely(connA?.client);
        await closeClientSafely(connB?.client);
        await admin.query('DELETE FROM public.multiplayer_rooms WHERE id = $1', [roomId]);
      }
    });

    it('locks room before player and rechecks room status after acquiring the lock', async () => {
      const { roomId } = await createRoomFixture(admin, {
        players: [
          { playerId: 'p1', isFinished: true },
          { playerId: 'p2', isFinished: false },
        ],
      });
      let connA: { client: Client; pid: number } | undefined;
      let connB: { client: Client; pid: number } | undefined;

      try {
        connA = await openTestClient();
        connB = await openTestClient();
        await connA.client.query('BEGIN');
        const resA = await callCommitProgress(connA.client, {
          roomId,
          playerId: 'p2',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: true,
        });
        expect(resA.ok).toBe(true);
        expect(resA.room_status).toBe('finished');

        const promiseB = callCommitProgress(connB.client, {
          roomId,
          playerId: 'p1',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: false,
        });

        await waitUntilBlocked(admin, connB.pid);
        await connA.client.query('COMMIT');

        const resB = await promiseB;
        expect(resB.ok).toBe(false);
        expect(resB.code).toBe('room_not_playing');
        expect(resB.room_status).toBe('finished');
      } finally {
        await closeClientSafely(connA?.client);
        await closeClientSafely(connB?.client);
        await admin.query('DELETE FROM public.multiplayer_rooms WHERE id = $1', [roomId]);
      }
    });

    it('avoids deadlock with mp_settle_auction in both lock-acquisition orders', async () => {
      // 5a: mp_commit_progress(finished) acquires room FOR UPDATE first, then mp_settle_auction waits and sees room_not_playing
      const fx1 = await createRoomFixture(admin, {
        players: [
          { playerId: 'p1', isFinished: true },
          { playerId: 'p2', isFinished: false, cash: 500_000 },
        ],
        openAuction: { leaderPlayerId: 'p2', currentBid: 100_000 },
      });
      let cA1: { client: Client; pid: number } | undefined;
      let cB1: { client: Client; pid: number } | undefined;

      try {
        cA1 = await openTestClient();
        cB1 = await openTestClient();
        await cA1.client.query('BEGIN');
        const resA1 = await callCommitProgress(cA1.client, {
          roomId: fx1.roomId,
          playerId: 'p2',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: true,
        });
        expect(resA1.ok).toBe(true);
        expect(resA1.room_status).toBe('finished');

        const settlePromise = callSettleAuction(cB1.client, {
          roomId: fx1.roomId,
          auctionId: fx1.auctionId!,
          nextStatus: 'settled',
          expectedBid: 100_000,
          expectedLeaderId: 'p2',
          actorPlayerId: 'p2',
        });

        await waitUntilBlocked(admin, cB1.pid);
        await cA1.client.query('COMMIT');

        const settleRes = await settlePromise;
        expect(settleRes.ok).toBe(false);
        expect(settleRes.code).toBe('room_not_playing');

        const { rows: aucRows1 } = await admin.query<{ status: string }>(
          'SELECT status FROM public.multiplayer_auctions WHERE id = $1',
          [fx1.auctionId],
        );
        expect(aucRows1[0]?.status).toBe('rejected');
      } finally {
        await closeClientSafely(cA1?.client);
        await closeClientSafely(cB1?.client);
        await admin.query('DELETE FROM public.multiplayer_rooms WHERE id = $1', [
          fx1.roomId,
        ]);
      }

      // 5b: mp_settle_auction acquires room FOR SHARE + auction + p2 FOR UPDATE first, then mp_commit_progress(finished) waits and finishes room
      const fx2 = await createRoomFixture(admin, {
        players: [
          { playerId: 'p1', isFinished: true },
          { playerId: 'p2', isFinished: false, cash: 500_000 },
        ],
        openAuction: { leaderPlayerId: 'p2', currentBid: 100_000 },
      });
      let cA2: { client: Client; pid: number } | undefined;
      let cB2: { client: Client; pid: number } | undefined;

      try {
        cA2 = await openTestClient();
        cB2 = await openTestClient();
        await cA2.client.query('BEGIN');
        const settleRes2 = await callSettleAuction(cA2.client, {
          roomId: fx2.roomId,
          auctionId: fx2.auctionId!,
          nextStatus: 'settled',
          expectedBid: 100_000,
          expectedLeaderId: 'p2',
          actorPlayerId: 'p2',
        });
        expect(settleRes2.ok).toBe(true);

        const commitPromise = callCommitProgress(cB2.client, {
          roomId: fx2.roomId,
          playerId: 'p2',
          expectedRevision: 0,
          replayLog: [{ type: 'quarter_turn', q: 1 }],
          isFinished: true,
        });

        await waitUntilBlocked(admin, cB2.pid);
        await cA2.client.query('COMMIT');

        const commitRes = await commitPromise;
        expect(commitRes.ok).toBe(true);
        expect(commitRes.room_status).toBe('finished');

        const { rows: roomRows2 } = await admin.query<{ status: string }>(
          'SELECT status FROM public.multiplayer_rooms WHERE id = $1',
          [fx2.roomId],
        );
        const { rows: aucRows2 } = await admin.query<{ status: string }>(
          'SELECT status FROM public.multiplayer_auctions WHERE id = $1',
          [fx2.auctionId],
        );
        expect(roomRows2[0]?.status).toBe('finished');
        expect(aucRows2[0]?.status).toBe('settled');
      } finally {
        await closeClientSafely(cA2?.client);
        await closeClientSafely(cB2?.client);
        await admin.query('DELETE FROM public.multiplayer_rooms WHERE id = $1', [
          fx2.roomId,
        ]);
      }
    });
  },
);
