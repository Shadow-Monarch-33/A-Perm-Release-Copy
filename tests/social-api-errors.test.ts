import { describe, expect, it } from "vitest";
import { friendlyRpcError } from "../src/v3/social/socialApi";

describe("friendlyRpcError", () => {
  it("hides missing-function errors from the server", () => {
    expect(
      friendlyRpcError({
        code: "PGRST202",
        message:
          "Could not find the function public.social_profile(p_handle) in the schema cache",
      }),
    ).toBe("This feature isn’t available on the server yet. Try again later.");
  });

  it("explains network failures", () => {
    expect(friendlyRpcError({ message: "TypeError: Failed to fetch" })).toMatch(
      /Couldn’t reach A Perm/,
    );
    expect(friendlyRpcError({})).toMatch(/Couldn’t reach A Perm/);
  });

  it("keeps messages raised on purpose by our database functions", () => {
    expect(friendlyRpcError({ code: "P0001", message: "That handle is taken." })).toBe(
      "That handle is taken.",
    );
  });
});
