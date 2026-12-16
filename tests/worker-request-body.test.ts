import { describe, expect, it } from "vitest";
import { readBoundedRequestText } from "../worker/src/requestBody";

describe("Worker request size bounds", () => {
  it("reads small JSON and an absent body", async () => {
    expect(await readBoundedRequestText(new Request("https://example.invalid", {
      method: "POST", body: '{"eventId":"333"}',
    }), 32)).toBe('{"eventId":"333"}');
    expect(await readBoundedRequestText(new Request("https://example.invalid"), 32)).toBe("");
  });

  it("counts UTF-8 bytes even without a declared length", async () => {
    expect(await readBoundedRequestText(new Request("https://example.invalid", {
      method: "POST", body: "éééé",
    }), 6)).toBeNull();
  });

  it("rejects oversized declared bodies before reading", async () => {
    expect(await readBoundedRequestText(new Request("https://example.invalid", {
      method: "POST", headers: { "Content-Length": "100" }, body: "fixture",
    }), 16)).toBeNull();
  });
});
