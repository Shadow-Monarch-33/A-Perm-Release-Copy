export const OAUTH_CALLBACK_PARAM = "aperm_auth_callback";

export interface OAuthCallbackParams {
  isCallback: boolean;
  code: string | null;
  error: string | null;
  errorDescription: string | null;
}

export function buildOAuthRedirectUrl(loc: Pick<Location, "origin" | "pathname">): string {
  const basePath = loc.pathname && loc.pathname !== "/" ? loc.pathname : "/";
  const url = new URL(basePath, loc.origin);
  url.searchParams.set(OAUTH_CALLBACK_PARAM, "1");
  return url.toString();
}

export function parseOAuthCallbackParams(search: string): OAuthCallbackParams {
  const params = new URLSearchParams(search);
  const flag = params.get(OAUTH_CALLBACK_PARAM);
  const code = params.get("code");
  const error = params.get("error");
  const errorDescription = params.get("error_description");
  const isCallback = flag === "1" && (Boolean(code) || Boolean(error));
  return {
    isCallback,
    code: code?.trim() || null,
    error: error?.trim() || null,
    errorDescription: errorDescription?.trim() || null,
  };
}

export function buildCleanPostOAuthUrl(
  loc: Pick<Location, "pathname" | "search" | "hash">,
): string {
  const params = new URLSearchParams(loc.search);
  params.delete(OAUTH_CALLBACK_PARAM);
  params.delete("code");
  params.delete("state");
  params.delete("error");
  params.delete("error_code");
  params.delete("error_description");
  const qs = params.toString();
  const basePath = loc.pathname || "/";
  const targetHash = loc.hash && loc.hash.startsWith("#/") ? loc.hash : "#/me";
  return `${basePath}${qs ? `?${qs}` : ""}${targetHash}`;
}
