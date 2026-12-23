import { NextResponse } from "next/server";
import { getGitHubEnv, isGitHubOAuthConfigured } from "@/lib/env";
import { exchangeOAuthCode, fetchGitHubUser } from "@/lib/github/client";
import { safeEqual } from "@/lib/security/crypto";
import { NO_STORE_HEADERS, resolveAppOrigin } from "@/lib/security/http";
import {
  clearOAuthStateCookie,
  readOAuthStatePayload,
  setGitHubSessionCookie,
} from "@/lib/security/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirectWithError(
  origin: string,
  code: string,
  request: Request,
): NextResponse {
  const response = NextResponse.redirect(`${origin}/?github_error=${code}`, {
    status: 302,
    headers: NO_STORE_HEADERS,
  });
  clearOAuthStateCookie(response, request);
  return response;
}

export async function GET(request: Request) {
  const origin = resolveAppOrigin(request);
  const url = new URL(request.url);

  if (url.searchParams.get("error")) {
    return redirectWithError(origin, "access_denied", request);
  }

  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  if (!code || !returnedState) {
    return redirectWithError(origin, "missing_params", request);
  }

  const statePayload = await readOAuthStatePayload();
  if (!statePayload || !safeEqual(statePayload.state, returnedState)) {
    return redirectWithError(origin, "invalid_state", request);
  }

  // Prefer dynamic per-session credentials sealed during POST /api/auth/github/login;
  // otherwise fall back to optional static server env credentials.
  const creds = statePayload.dynamicCredentials
    ? {
        clientId: statePayload.dynamicCredentials.clientId,
        clientSecret: statePayload.dynamicCredentials.clientSecret,
        redirectUri: statePayload.dynamicCredentials.redirectUri,
      }
    : isGitHubOAuthConfigured()
      ? (() => {
          const env = getGitHubEnv();
          return {
            clientId: env.GITHUB_CLIENT_ID,
            clientSecret: env.GITHUB_CLIENT_SECRET,
            redirectUri: env.GITHUB_REDIRECT_URI,
          };
        })()
      : null;

  if (!creds) {
    return redirectWithError(origin, "not_configured", request);
  }

  try {
    const accessToken = await exchangeOAuthCode({
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      code,
      redirectUri: creds.redirectUri,
    });
    const user = await fetchGitHubUser(accessToken);

    const response = NextResponse.redirect(`${origin}/?github=connected`, {
      status: 302,
      headers: NO_STORE_HEADERS,
    });
    // Immediately discard the OAuth state cookie (including any dynamic clientSecret).
    clearOAuthStateCookie(response, request);
    setGitHubSessionCookie(response, accessToken, user, request);
    return response;
  } catch {
    return redirectWithError(origin, "oauth_failed", request);
  }
}
