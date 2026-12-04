import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_REAUTH_AGE_SECONDS = 600;
const MAX_FUTURE_SKEW_SECONDS = 60;
const ALLOWED_EMAIL_OTP_AMR_METHODS = new Set(["otp", "magiclink"]);

interface JwtClaims {
  sub?: unknown;
  amr?: unknown;
}

interface AmrEntry {
  method?: unknown;
  timestamp?: unknown;
}

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function decodeJwtClaims(jwt: string): JwtClaims | null {
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const parsed = JSON.parse(atob(padded)) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as JwtClaims) : null;
  } catch {
    return null;
  }
}

function hasFreshEmailOtpAmr(
  claims: JwtClaims | null,
  verifiedUserId: string,
  nowSeconds: number,
): boolean {
  if (!claims || claims.sub !== verifiedUserId) {
    return false;
  }
  if (!Array.isArray(claims.amr)) {
    return false;
  }

  return claims.amr.some((raw) => {
    if (!raw || typeof raw !== "object") return false;
    const entry = raw as AmrEntry;
    if (
      typeof entry.method !== "string" ||
      !ALLOWED_EMAIL_OTP_AMR_METHODS.has(entry.method)
    ) {
      return false;
    }
    if (
      typeof entry.timestamp !== "number" ||
      !Number.isFinite(entry.timestamp)
    ) {
      return false;
    }
    const age = nowSeconds - entry.timestamp;
    return age >= -MAX_FUTURE_SKEW_SECONDS && age <= MAX_REAUTH_AGE_SECONDS;
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Server configuration missing" }, 500);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const jwt = match?.[1]?.trim();
  if (!jwt) {
    return jsonResponse({ error: "Authentication required" }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const {
    data: { user },
    error: userError,
  } = await supabaseAdmin.auth.getUser(jwt);

  if (userError || !user?.id) {
    return jsonResponse({ error: "Invalid or expired session" }, 401);
  }

  const claims = decodeJwtClaims(jwt);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!hasFreshEmailOtpAmr(claims, user.id, nowSeconds)) {
    return jsonResponse(
      {
        error:
          "Fresh email verification is required before deleting your account.",
        code: "REAUTH_REQUIRED",
      },
      403,
    );
  }

  // Remove all private avatar objects (paginated) before purging account and auth user.
  const isMissingBucketError = (msg: string | undefined) =>
    Boolean(msg && /bucket.*not found|not found/i.test(msg));

  const PAGE_SIZE = 100;
  // Drain the first page: advancing an offset after deleting shifts rows and skips files.
  while (true) {
    const { data: avatarObjects, error: listAvatarError } = await supabaseAdmin.storage
      .from("avatars")
      .list(user.id, { limit: PAGE_SIZE, offset: 0 });

    if (listAvatarError) {
      if (isMissingBucketError(listAvatarError.message)) {
        break;
      }
      return jsonResponse(
        {
          error: "Failed to list private profile photos before deletion. Retry deletion.",
          code: "AVATAR_CLEANUP_FAILED",
          detail: listAvatarError.message,
        },
        500,
      );
    }

    if (!Array.isArray(avatarObjects) || avatarObjects.length === 0) {
      break;
    }

    const paths = avatarObjects
      .map((obj) => (obj?.name ? `${user.id}/${obj.name}` : null))
      .filter((p): p is string => Boolean(p));

    if (paths.length > 0) {
      const { error: removeAvatarError } = await supabaseAdmin.storage
        .from("avatars")
        .remove(paths);
      if (removeAvatarError) {
        return jsonResponse(
          {
            error: "Failed to delete private profile photos. Retry deletion.",
            code: "AVATAR_CLEANUP_FAILED",
            detail: removeAvatarError.message,
          },
          500,
        );
      }
    }

    if (paths.length === 0) {
      return jsonResponse(
        { error: "Could not identify private profile photos for deletion.", code: "AVATAR_CLEANUP_FAILED" },
        500,
      );
    }
  }

  const { data: purgeData, error: purgeError } = await supabaseAdmin.rpc(
    "sync_admin_purge_account",
    { target_account_id: user.id },
  );

  if (purgeError) {
    return jsonResponse(
      { error: "Failed to purge account data", detail: purgeError.message },
      500,
    );
  }

  const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(
    user.id,
  );

  if (
    deleteError &&
    !/not found/i.test(deleteError.message ?? "")
  ) {
    return jsonResponse(
      {
        error:
          "Account data was frozen and purged, but auth removal failed. Retry deletion.",
        code: "AUTH_DELETE_RETRYABLE",
      },
      500,
    );
  }

  return jsonResponse(
    {
      ok: true,
      deletedAccountId: user.id,
      purge: purgeData,
    },
    200,
  );
});
