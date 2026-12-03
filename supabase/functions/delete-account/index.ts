import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_REAUTH_AGE_SECONDS = 600;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function decodeJwtIat(jwt: string): number | null {
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { iat?: unknown };
    return typeof payload.iat === "number" && Number.isFinite(payload.iat)
      ? payload.iat
      : null;
  } catch {
    return null;
  }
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

  const iat = decodeJwtIat(jwt);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (iat === null || nowSeconds - iat > MAX_REAUTH_AGE_SECONDS) {
    return jsonResponse(
      {
        error:
          "Fresh email verification is required before deleting your account.",
        code: "REAUTH_REQUIRED",
      },
      403,
    );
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
