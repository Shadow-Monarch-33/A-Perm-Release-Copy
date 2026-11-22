#!/usr/bin/env node
import assert from "node:assert/strict";

const frontendUrl = (process.env.FRONTEND_URL ?? "").trim().replace(/\/+$/, "");
const apiUrl = (process.env.API_URL ?? "").trim().replace(/\/+$/, "");
const strictHeaders =
  process.argv.includes("--strict-headers") ||
  frontendUrl.startsWith("https://");

if (!frontendUrl || !apiUrl) {
  console.error(
    "Usage: FRONTEND_URL=https://aperm.app API_URL=https://api.aperm.app node scripts/post-deploy-smoke.mjs [--strict-headers]",
  );
  process.exit(2);
}

const frontendOrigin =
  (process.env.FRONTEND_ORIGIN ?? "").trim() || new URL(frontendUrl).origin;

async function mustOk(label, url, init) {
  const res = await fetch(url, init);
  assert.equal(
    res.status,
    200,
    `${label}: expected 200 from ${url}, got ${res.status}`,
  );
  return res;
}

async function run() {
  // 1. Frontend HTML & security headers
  const rootRes = await mustOk("Frontend root", `${frontendUrl}/`);
  if (strictHeaders) {
    assert.equal(
      rootRes.headers.get("x-content-type-options"),
      "nosniff",
      "Missing X-Content-Type-Options: nosniff",
    );
    assert.equal(
      rootRes.headers.get("x-frame-options"),
      "DENY",
      "Missing X-Frame-Options: DENY",
    );
    const csp = rootRes.headers.get("content-security-policy") ?? "";
    assert.ok(csp.length > 0, "Missing Content-Security-Policy header");
    assert.ok(!csp.includes("*"), "CSP header must not contain wildcard '*'");
  }
  console.log("[smoke] 1/10 Frontend root & headers OK");

  // 2. PWA & legal/license artifacts
  await mustOk("Web manifest", `${frontendUrl}/manifest.webmanifest`);
  await mustOk("Service worker", `${frontendUrl}/sw.js`);
  const noticesText = await (
    await mustOk("Third-party notices", `${frontendUrl}/THIRD_PARTY_NOTICES.txt`)
  ).text();
  assert.ok(noticesText.includes("A Perm"), "THIRD_PARTY_NOTICES.txt missing A Perm notice");
  const f2lText = await (
    await mustOk("Algorithm dataset F2L", `${frontendUrl}/algorithms/f2l-v1.json`)
  ).text();
  assert.ok(!f2lText.includes("work/bulk/"), "f2l-v1.json leaked local work/bulk/ path");
  await mustOk("Logiqx GPL-3.0 license", `${frontendUrl}/algorithms/LICENSE-Logiqx.txt`);
  console.log("[smoke] 2/10 PWA & license artifacts OK");

  // 3. API health
  const healthRes = await mustOk("API health", `${apiUrl}/api/health`);
  const health = await healthRes.json();
  assert.equal(health.ok, true, "API health ok !== true");
  assert.equal(typeof health.version, "string", "API health missing version");
  console.log(`[smoke] 3/10 API health OK (version=${health.version})`);

  // 4. Nonexistent room returns 404 without allocating state
  const missingRes = await fetch(`${apiUrl}/api/rooms/ZZZZZZ/join`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: frontendOrigin,
    },
    body: JSON.stringify({ nickname: "SmokeGuest" }),
  });
  assert.equal(missingRes.status, 404, `Missing room expected 404, got ${missingRes.status}`);
  console.log("[smoke] 4/10 Missing room 404 check OK");

  // 5. Room lifecycle: create -> join -> WS post-connect auth -> ping/pong -> leave_room
  const createRes = await fetch(`${apiUrl}/api/rooms`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: frontendOrigin,
    },
    body: JSON.stringify({ nickname: "SmokeHost", eventId: "333" }),
  });
  assert.equal(createRes.status, 201, `Create room expected 201, got ${createRes.status}`);
  const created = await createRes.json();
  assert.match(created.roomCode, /^[A-Z0-9]{6}$/, "Invalid created roomCode");
  assert.ok(created.participantToken, "Missing host participantToken");

  const joinRes = await fetch(`${apiUrl}/api/rooms/${created.roomCode}/join`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: frontendOrigin,
    },
    body: JSON.stringify({ nickname: "SmokeGuest" }),
  });
  assert.equal(joinRes.status, 200, `Join room expected 200, got ${joinRes.status}`);
  const joined = await joinRes.json();
  assert.ok(joined.participantToken, "Missing guest participantToken");

  const wsUrlObj = new URL(`/api/rooms/${created.roomCode}/ws`, `${apiUrl}/`);
  wsUrlObj.protocol = wsUrlObj.protocol === "https:" ? "wss:" : "ws:";
  assert.equal(wsUrlObj.search, "", "WS URL must not leak token query params");

  await new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrlObj.toString());
    let sawStateSync = false;
    let sawPong = false;
    const timer = setTimeout(() => {
      try {
        ws.close();
      } catch {
        // ignore
      }
      reject(new Error("WebSocket smoke check timed out"));
    }, 8000);

    ws.addEventListener("open", () => {
      ws.send(JSON.stringify({ type: "auth", token: created.participantToken }));
    });
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.type === "error") {
        clearTimeout(timer);
        ws.close();
        reject(new Error(`WS error ${msg.code}: ${msg.message}`));
        return;
      }
      if (msg.type === "state_sync" && !sawStateSync) {
        sawStateSync = true;
        assert.equal(msg.state?.roomCode, created.roomCode);
        ws.send(JSON.stringify({ type: "ping", clientTime: Date.now() }));
      } else if (msg.type === "pong" && !sawPong) {
        sawPong = true;
        ws.send(JSON.stringify({ type: "leave_room" }));
        clearTimeout(timer);
        ws.close();
        resolve();
      }
    });
    ws.addEventListener("error", (err) => {
      clearTimeout(timer);
      reject(err instanceof Error ? err : new Error("WebSocket error"));
    });
  });
  console.log(`[smoke] 5/10 Room & WS post-connect auth lifecycle OK (${created.roomCode})`);

  // 6. Community GET strips internal fields
  const feedRes = await mustOk("Community feed GET", `${apiUrl}/api/community/solves`, {
    headers: { Origin: frontendOrigin },
  });
  const feed = await feedRes.json();
  assert.ok(Array.isArray(feed.solves), "Community feed solves must be an array");
  for (const s of feed.solves) {
    assert.equal("clientSolveId" in s, false, "Community GET leaked clientSolveId");
    assert.equal("deleteToken" in s, false, "Community GET leaked deleteToken");
    assert.equal("deleteTokenHash" in s, false, "Community GET leaked deleteTokenHash");
  }
  console.log("[smoke] 6/10 Community GET privacy hygiene OK");

  // 7. Community POST invalid scramble rejected with 400 INVALID_SCRAMBLE
  const badScrambleRes = await fetch(`${apiUrl}/api/community/solves`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: frontendOrigin,
    },
    body: JSON.stringify({
      eventId: "333",
      scramble: "INVALID SCRAMBLE $$$",
      durationMs: 9123,
      inspectionPenalty: "none",
      manualPenalty: "none",
      highlightType: "pb",
      clientSolveId: `smoke-bad-scramble-${Date.now()}`,
      displayName: "SwiftCuber123",
    }),
  });
  assert.equal(badScrambleRes.status, 400, "Invalid scramble must return 400");
  const badScrambleBody = await badScrambleRes.json();
  assert.equal(badScrambleBody.error, "INVALID_SCRAMBLE");
  console.log("[smoke] 7/10 Community invalid scramble rejection OK");

  // 8. Community POST arbitrary free-text displayName rejected with 400 INVALID_HANDLE
  const badHandleRes = await fetch(`${apiUrl}/api/community/solves`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: frontendOrigin,
    },
    body: JSON.stringify({
      eventId: "333",
      scramble: "R U R' U' F2 L D'",
      durationMs: 9123,
      inspectionPenalty: "none",
      manualPenalty: "none",
      highlightType: "pb",
      clientSolveId: `smoke-bad-handle-${Date.now()}`,
      displayName: "Real Name",
    }),
  });
  assert.equal(badHandleRes.status, 400, "Free-text handle must return 400");
  const badHandleBody = await badHandleRes.json();
  assert.equal(badHandleBody.error, "INVALID_HANDLE");
  console.log("[smoke] 8/10 Community handle enforcement OK");

  // 9. Untrusted Origin blocked with 403
  const evilOriginRes = await fetch(`${apiUrl}/api/rooms`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil.example",
    },
    body: JSON.stringify({ nickname: "SmokeEvil", eventId: "333" }),
  });
  assert.equal(evilOriginRes.status, 403, `Evil origin expected 403, got ${evilOriginRes.status}`);
  console.log("[smoke] 9/10 Untrusted Origin 403 check OK");

  // 10. Unauthenticated admin moderation DELETE fails closed (401 or 503)
  const adminRes = await fetch(
    `${apiUrl}/api/admin/community/solves/smoke-nonexistent`,
    {
      method: "DELETE",
      headers: { Origin: frontendOrigin },
    },
  );
  assert.ok(
    adminRes.status === 401 || adminRes.status === 503,
    `Admin DELETE without auth expected 401 or 503, got ${adminRes.status}`,
  );
  console.log(`[smoke] 10/10 Admin moderation fail-closed check OK (${adminRes.status})`);

  console.log("\n[smoke] ALL 10 POST-DEPLOY SMOKE CHECKS PASSED.");
}

run().catch((err) => {
  console.error("\n[smoke] FAILED:", err);
  process.exit(1);
});
