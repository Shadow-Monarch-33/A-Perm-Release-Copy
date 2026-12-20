/** Resolve only the signed-in user's claimed username via the owning auth service. */
export async function resolveCommunityIdentity(
  body: unknown,
  authorization: string | null | undefined,
  auth: { url?: string; publishableKey?: string; local?: boolean },
): Promise<{ ok: true; username?: string } | { ok: false; status: number; message: string }> {
  if (!body || typeof body !== "object" || !("communityUsername" in body)) return { ok: true };
  const username = body.communityUsername;
  if (typeof username !== "string" || !/^[A-Za-z0-9_]{3,24}$/.test(username)) {
    return { ok: false, status: 400, message: "Choose a valid Community username." };
  }
  if (!authorization || authorization.length > 8192 || !/^Bearer [^\s]+$/i.test(authorization)) {
    return { ok: false, status: 401, message: "Sign in again to share with your username." };
  }
  try {
    const origin = new URL(auth.url ?? "");
    if ((!auth.local && origin.protocol !== "https:")
      || (auth.local && origin.hostname !== "127.0.0.1")
      || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash
      || !auth.publishableKey) throw new Error("Not configured");
    const response = await fetch(new URL("/rest/v1/rpc/account_identity", origin), {
      method: "POST",
      headers: { authorization, apikey: auth.publishableKey, "content-type": "application/json" },
      body: "{}",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 401 || response.status === 403) return { ok: false, status: 401, message: "Sign in again to share with your username." };
    if (!response.ok) throw new Error("Account verification unavailable");
    const identity = await response.json() as { username?: string } | null;
    if (identity?.username !== username) return { ok: false, status: 409, message: "Your username changed. Re-enable username sharing in Settings." };
    return { ok: true, username };
  } catch {
    return { ok: false, status: 503, message: "Username sharing couldn’t verify your account. Try again, or use a generated handle." };
  }
}
