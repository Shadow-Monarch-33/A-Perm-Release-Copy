import { expect, it } from "vitest";
import worker from "../worker/src/index";
import type { WorkerEnv } from "../worker/src/cfTypes";

it("signs a short-lived room receipt only when configured, binding both account IDs", async () => {
  const actor = "48c9100e-408b-4b74-a768-02640872a218";
  const recipient = "a846d9fa-37c6-46e9-bd8a-cbc759beef1d";
  const secret = "local-only-proof-fixture-not-deployed";
  let createdCode = "";
  const namespace = {
    idFromName: (name: string) => name,
    get: (name: unknown) => ({
      fetch: async () => {
        createdCode = String(name);
        return Response.json({roomCode: createdCode, participantId: "host"}, {status: 201});
      },
    }),
  };
  const env: WorkerEnv = { ROOMS: namespace, COMMUNITY: namespace, ALLOWED_ORIGINS: "https://aperm.example" };
  function request() {
    return new Request("https://aperm.example/api/rooms", { method:"POST", headers:{Origin:"https://aperm.example"},
      body: JSON.stringify({nickname:"QACuber",eventId:"333",socialActor:actor,socialRecipient:recipient}) });
  }
  expect(await (await worker.fetch(request(), env)).json()).not.toHaveProperty("socialProof");
  const res = await worker.fetch(request(), {...env,SOCIAL_ROOM_PROOF_KEY:secret});
  expect(res.status).toBe(201);
  expect(res.headers.get("cache-control")).toBe("no-store");
  const { socialProof } = await res.json() as { socialProof: string };
  const [expires, hash] = socialProof.split(".");
  expect(Number(expires) - Math.floor(Date.now()/1000)).toBeLessThanOrEqual(120);
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["verify"]);
  const bytes = Uint8Array.from(hash.match(/../g)!, b=>parseInt(b,16));
  const verify = (target: string) => crypto.subtle.verify("HMAC", key, bytes, enc.encode([actor,target,createdCode,expires].join(":")));
  await expect(verify(recipient)).resolves.toBe(true);
  await expect(verify(actor)).resolves.toBe(false);
});

it("issues a recipient-bound proof for an existing lobby only to its host", async () => {
  const { RoomEngine } = await import("../worker/src/roomEngine");
  const actor = "48c9100e-408b-4b74-a768-02640872a218";
  const recipient = "a846d9fa-37c6-46e9-bd8a-cbc759beef1d";
  const code = "R7KM2Q";
  const secret = "local-only-invite-proof-fixture";
  const created = RoomEngine.create(code, "SwiftCuber100", "333");
  if ("errorCode" in created) throw new Error(created.errorMessage);
  const { engine, hostToken } = created;
  const namespace = {
    idFromName: (name: string) => name,
    get: (name: unknown) => ({
      fetch: async (url: RequestInfo | URL, init?: RequestInit) => {
        expect(String(url)).toBe("https://room.internal/internal/invite-proof");
        expect(name).toBe(code);
        const input: unknown = JSON.parse(String(init?.body));
        expect(input).toEqual({ participantToken: expect.any(String) });
        const token = (input as { participantToken: unknown }).participantToken;
        return engine.canInviteGuest(token)
          ? Response.json({})
          : Response.json({ error: "INVITE_UNAVAILABLE" }, { status: 409 });
      },
    }),
  };
  const env: WorkerEnv = {
    ROOMS: namespace, COMMUNITY: namespace, ALLOWED_ORIGINS: "https://aperm.example",
    SOCIAL_ROOM_PROOF_KEY: secret,
  };
  const send = (token: string, target = recipient) => worker.fetch(
    new Request(`https://aperm.example/api/rooms/${code}/invite-proof`, {
      method: "POST", body: JSON.stringify({ socialActor: actor, socialRecipient: target, participantToken: token }),
      headers: { Origin: "https://aperm.example" },
    }), env,
  );
  const denied = await send("incorrect-token");
  expect(denied.status).toBe(409);
  expect(await denied.json()).not.toHaveProperty("socialProof");
  expect((await send(hostToken, actor.toUpperCase())).status).toBe(400);

  const granted = await send(hostToken);
  expect(granted.status).toBe(200);
  expect(granted.headers.get("cache-control")).toBe("no-store");
  const payload = await granted.json() as { socialProof: string };
  expect(Object.keys(payload)).toEqual(["socialProof"]);
  const [expires, hash] = payload.socialProof.split(".");
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const bytes = Uint8Array.from(hash.match(/../g)!, value => parseInt(value, 16));
  const verify = (subject: string, room: string) =>
    crypto.subtle.verify("HMAC", key, bytes, enc.encode([actor, subject, room, expires].join(":")));
  await expect(verify(recipient, code)).resolves.toBe(true);
  await expect(verify(actor, code)).resolves.toBe(false);
  await expect(verify(recipient, "FFFFFF")).resolves.toBe(false);

  const guest = engine.join("AnotherCuber");
  if ("errorCode" in guest) throw new Error(guest.errorMessage);
  expect((await send(hostToken)).status).toBe(409);
  expect((await send(guest.participantToken)).status).toBe(409);
  engine.record.players.splice(1);
  engine.record.expiresAt = Date.now() - 1;
  expect((await send(hostToken)).status).toBe(409);
});
