import { createHmac } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:55421";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? "";
const SUPABASE_JWT_SECRET =
  process.env.SUPABASE_JWT_SECRET ??
  "super-secret-jwt-token-with-at-least-32-characters-long";
const MAILPIT_URL = process.env.SUPABASE_MAILPIT_URL ?? "http://127.0.0.1:55424";
const RUN_INTEGRATION =
  process.env.RUN_SUPABASE_TESTS === "1" && SUPABASE_ANON_KEY.length > 0;

function signLocalHs256Jwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", SUPABASE_JWT_SECRET)
    .update(`${header}.${body}`)
    .digest("base64url");
  return `${header}.${body}.${sig}`;
}

async function fetchLatestOtp(email: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/messages`);
    if (res.ok) {
      const data = (await res.json()) as {
        messages?: Array<{
          ID: string;
          To?: Array<{ Address: string }>;
        }>;
      };
      const match = (data.messages ?? []).find((m) =>
        (m.To ?? []).some(
          (t) => t.Address.toLowerCase() === email.toLowerCase(),
        ),
      );
      if (match) {
        const msgRes = await fetch(
          `${MAILPIT_URL}/api/v1/message/${match.ID}`,
        );
        if (msgRes.ok) {
          const msg = (await msgRes.json()) as {
            HTML?: string;
            Text?: string;
          };
          const body = `${msg.Text ?? ""} ${msg.HTML ?? ""}`;
          const codeMatch = body.match(/\b(\d{6})\b/);
          if (codeMatch) return codeMatch[1];
        }
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for OTP email for ${email}`);
}

async function signInTestUser(email: string): Promise<SupabaseClient> {
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: otpError } = await client.auth.signInWithOtp({ email });
  if (otpError) throw otpError;

  const token = await fetchLatestOtp(email);
  const { error: verifyError } = await client.auth.verifyOtp({
    email,
    token,
    type: "email",
  });
  if (verifyError) throw verifyError;
  return client;
}

describe.skipIf(!RUN_INTEGRATION)(
  "Local Supabase Postgres sync protocol",
  () => {
    it("enforces auth, owner isolation, idempotency, CAS conflicts, tombstones, pagination, and deleted-account gate", async () => {
      const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      // 1. Anon RPCs must be denied.
      const anonPull = await anon.rpc("sync_pull", {
        after_cursor: 0,
        page_limit: 10,
      });
      expect(anonPull.error).toBeTruthy();

      const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const alice = await signInTestUser(`alice-${suffix}@local.test`);
      const bob = await signInTestUser(`bob-${suffix}@local.test`);

      // 2. Push session + 2 solves as Alice.
      const push1 = await alice.rpc("sync_push", {
        ops: [
          {
            opId: "op-sess-1",
            kind: "session",
            entityId: "sess-a",
            mutation: "create",
            payload: {
              id: "sess-a",
              eventId: "333",
              name: "Alice Main",
              createdAt: 1000,
              updatedAt: 1000,
              archived: false,
            },
            observedFieldVersions: {},
          },
          {
            opId: "op-solve-1",
            kind: "solve",
            entityId: "solve-a1",
            mutation: "create",
            payload: {
              id: "solve-a1",
              duration: 1200,
              scramble: "R U R' U'",
              completedAt: 1100,
              resultVersion: 2,
              inspectionPenalty: "none",
              manualPenalty: "none",
              eventId: "333",
              sessionId: "sess-a",
            },
            observedFieldVersions: {},
          },
          {
            opId: "op-solve-2",
            kind: "solve",
            entityId: "solve-a2",
            mutation: "create",
            payload: {
              id: "solve-a2",
              duration: 1300,
              scramble: "U R U' R'",
              completedAt: 1200,
              resultVersion: 2,
              inspectionPenalty: "none",
              manualPenalty: "none",
              eventId: "333",
              sessionId: "sess-a",
            },
            observedFieldVersions: {},
          },
        ],
      });
      expect(push1.error).toBeNull();
      const acks1 = push1.data as Array<{ opId: string; outcome: string }>;
      expect(acks1.map((a) => a.outcome)).toEqual([
        "accepted",
        "accepted",
        "accepted",
      ]);

      // 3. Exact retry returns duplicate; reused opId with differing payload returns error.
      const retrySame = await alice.rpc("sync_push", {
        ops: [
          {
            opId: "op-solve-1",
            kind: "solve",
            entityId: "solve-a1",
            mutation: "create",
            payload: {
              id: "solve-a1",
              duration: 1200,
              scramble: "R U R' U'",
              completedAt: 1100,
              resultVersion: 2,
              inspectionPenalty: "none",
              manualPenalty: "none",
              eventId: "333",
              sessionId: "sess-a",
            },
            observedFieldVersions: {},
          },
        ],
      });
      expect((retrySame.data as Array<{ outcome: string }>)[0].outcome).toBe(
        "duplicate",
      );

      const retryMutated = await alice.rpc("sync_push", {
        ops: [
          {
            opId: "op-solve-1",
            kind: "solve",
            entityId: "solve-a1",
            mutation: "create",
            payload: {
              id: "solve-a1",
              duration: 9999,
              scramble: "R U R' U'",
              completedAt: 1100,
              resultVersion: 2,
              inspectionPenalty: "none",
              manualPenalty: "none",
              eventId: "333",
              sessionId: "sess-a",
            },
            observedFieldVersions: {},
          },
        ],
      });
      expect((retryMutated.data as Array<{ outcome: string }>)[0].outcome).toBe(
        "error",
      );

      // 4. Owner isolation: Bob's pull sees 0 changes.
      const bobPull = await bob.rpc("sync_pull", {
        after_cursor: 0,
        page_limit: 50,
      });
      expect(bobPull.error).toBeNull();
      expect((bobPull.data as { changes: unknown[] }).changes).toHaveLength(0);

      // 5. Field-level CAS: valid penalty edit succeeds, stale edit conflicts.
      const casWin = await alice.rpc("sync_push", {
        ops: [
          {
            opId: "op-pen-win",
            kind: "solve",
            entityId: "solve-a1",
            mutation: "update",
            payload: { id: "solve-a1", manualPenalty: "+2" },
            fieldPatch: { manualPenalty: "+2" },
            observedFieldVersions: {},
          },
        ],
      });
      expect((casWin.data as Array<{ outcome: string }>)[0].outcome).toBe(
        "accepted",
      );

      const casLose = await alice.rpc("sync_push", {
        ops: [
          {
            opId: "op-pen-lose",
            kind: "solve",
            entityId: "solve-a1",
            mutation: "update",
            payload: { id: "solve-a1", manualPenalty: "dnf" },
            fieldPatch: { manualPenalty: "dnf" },
            observedFieldVersions: {},
          },
        ],
      });
      expect((casLose.data as Array<{ outcome: string }>)[0].outcome).toBe(
        "conflict",
      );

      // 6. Bounded pagination in commit order.
      const page1 = await alice.rpc("sync_pull", {
        after_cursor: 0,
        page_limit: 2,
      });
      const p1 = page1.data as {
        changes: Array<{ seq: number }>;
        nextCursor: number;
        hasMore: boolean;
      };
      expect(p1.changes).toHaveLength(2);
      expect(p1.hasMore).toBe(true);
      expect(p1.changes[0].seq).toBeLessThan(p1.changes[1].seq);

      const page2 = await alice.rpc("sync_pull", {
        after_cursor: p1.nextCursor,
        page_limit: 10,
      });
      const p2 = page2.data as {
        changes: Array<{ seq: number }>;
        hasMore: boolean;
      };
      expect(p2.changes.length).toBeGreaterThanOrEqual(2);
      expect(p2.hasMore).toBe(false);

      // 7. Session deletion atomically tombstones child solves; late child create conflicts.
      const delSess = await alice.rpc("sync_push", {
        ops: [
          {
            opId: "op-del-sess",
            kind: "session",
            entityId: "sess-a",
            mutation: "delete",
            payload: { id: "sess-a" },
            observedFieldVersions: {},
          },
          {
            opId: "op-late-child",
            kind: "solve",
            entityId: "solve-a3",
            mutation: "create",
            payload: {
              id: "solve-a3",
              duration: 1400,
              scramble: "F R U R' U' F'",
              completedAt: 1300,
              resultVersion: 2,
              inspectionPenalty: "none",
              manualPenalty: "none",
              eventId: "333",
              sessionId: "sess-a",
            },
            observedFieldVersions: {},
          },
        ],
      });
      const delAcks = delSess.data as Array<{ outcome: string }>;
      expect(delAcks[0].outcome).toBe("accepted");
      expect(delAcks[1].outcome).toBe("conflict");

      // 8. Public/authenticated sync_begin_delete is revoked; genuine deletion runs via Edge Function.
      const directBeginDel = await alice.rpc("sync_begin_delete");
      expect(directBeginDel.error).toBeTruthy();

      // Bob pushes a record to verify he is completely unaffected by Alice's deletion.
      const bobPush = await bob.rpc("sync_push", {
        ops: [
          {
            opId: "op-bob-1",
            kind: "session",
            entityId: "sess-b",
            mutation: "create",
            payload: {
              id: "sess-b",
              eventId: "333",
              name: "Bob Main",
              createdAt: 2000,
              updatedAt: 2000,
              archived: false,
            },
            observedFieldVersions: {},
          },
        ],
      });
      expect(bobPush.error).toBeNull();

      // Unauthenticated call to delete-account must be rejected.
      const unauthDel = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
        },
      });
      expect(unauthDel.status).toBe(401);

      // Refreshed/forged-fresh-iat JWTs without a recent email OTP amr entry must be rejected (403 REAUTH_REQUIRED).
      const { data: bobSessionData } = await bob.auth.getSession();
      const bobSession = bobSessionData.session!;
      const bobUserId = bobSession.user.id;
      const nowSec = Math.floor(Date.now() / 1000);
      const baseClaims = {
        aud: "authenticated",
        exp: nowSec + 3600,
        iat: nowSec,
        sub: bobUserId,
        email: bobSession.user.email,
        role: "authenticated",
        session_id: (JSON.parse(Buffer.from(bobSession.access_token.split(".")[1], "base64url").toString()) as { session_id?: string }).session_id,
      };

      for (const badAmr of [
        undefined,
        [{ method: "otp", timestamp: nowSec - 700 }], // stale otp amr despite fresh iat
        [{ method: "token_refresh", timestamp: nowSec }],
        [{ method: "oauth", timestamp: nowSec }],
        [{ method: "otp", timestamp: nowSec + 300 }], // future-skewed amr
      ]) {
        const jwt = signLocalHs256Jwt(
          badAmr === undefined ? baseClaims : { ...baseClaims, amr: badAmr },
        );
        const res = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwt}`,
            apikey: SUPABASE_ANON_KEY,
            "Content-Type": "application/json",
          },
        });
        expect(res.status).toBe(403);
        const body = (await res.json()) as { code?: string };
        expect(body.code).toBe("REAUTH_REQUIRED");
      }

      // Verify real refreshSession updates iat without advancing the otp amr timestamp.
      await new Promise((r) => setTimeout(r, 1100));
      const { data: refreshedBob } = await bob.auth.refreshSession();
      const refreshedClaims = JSON.parse(
        Buffer.from(
          refreshedBob.session!.access_token.split(".")[1],
          "base64url",
        ).toString(),
      ) as { iat: number; amr: Array<{ method: string; timestamp: number }> };
      expect(refreshedClaims.iat).toBeGreaterThan(
        refreshedClaims.amr[0].timestamp,
      );

      // Fresh OTP-verified session deletes Alice's account, purges data, and removes Auth user.
      const { data: aliceSessionData } = await alice.auth.getSession();
      const aliceJwt = aliceSessionData.session?.access_token;
      expect(aliceJwt).toBeTruthy();

      const delRes = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${aliceJwt}`,
          apikey: SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
        },
      });
      expect(delRes.status).toBe(200);
      const delBody = (await delRes.json()) as { ok?: boolean; deletedAccountId?: string };
      expect(delBody.ok).toBe(true);
      expect(delBody.deletedAccountId).toBeTruthy();

      // Stale JWT is rejected by sync RPCs and Auth getUser after deletion.
      const afterDelPull = await alice.rpc("sync_pull", {
        after_cursor: 0,
        page_limit: 10,
      });
      expect(afterDelPull.error).toBeTruthy();

      const afterDelPush = await alice.rpc("sync_push", {
        ops: [
          {
            opId: "op-after-del",
            kind: "session",
            entityId: "sess-ghost",
            mutation: "create",
            payload: {
              id: "sess-ghost",
              eventId: "333",
              name: "Ghost",
              createdAt: 3000,
              updatedAt: 3000,
              archived: false,
            },
            observedFieldVersions: {},
          },
        ],
      });
      expect(afterDelPush.error).toBeTruthy();

      const afterDelUser = await alice.auth.getUser(aliceJwt);
      expect(afterDelUser.error).toBeTruthy();

      // Bob's account and data remain completely intact.
      const bobPullAfter = await bob.rpc("sync_pull", {
        after_cursor: 0,
        page_limit: 10,
      });
      expect(bobPullAfter.error).toBeNull();
      expect((bobPullAfter.data as { changes: unknown[] }).changes).toHaveLength(1);
    }, 30000);
  },
);
