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
