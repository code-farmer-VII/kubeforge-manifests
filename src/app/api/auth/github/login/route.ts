import { NextResponse } from "next/server";
import { getGitHubEnv, isGitHubOAuthConfigured } from "@/lib/env";
import {
  dynamicOAuthRequestSchema,
  formatZodIssues,
} from "@/lib/k8s/validators";
import { generateRandomToken } from "@/lib/security/crypto";
import {
  errorResponse,
  isAllowedRedirectOrigin,
  jsonResponse,
  NO_STORE_HEADERS,
  readJsonBodyWithLimit,
  resolveAppOrigin,
  verifySameOrigin,
} from "@/lib/security/http";
import { setOAuthStateCookie } from "@/lib/security/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function buildAuthorizeUrl(
  clientId: string,
  redirectUri: string,
  state: string,
): string {
  const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("scope", "repo");
  authorizeUrl.searchParams.set("state", state);
  return authorizeUrl.toString();
}

/**
 * Optional one-click OAuth start when server-wide env vars are configured.
 */
export async function GET(request: Request) {
  const origin = resolveAppOrigin(request);

  if (!isGitHubOAuthConfigured()) {
    return NextResponse.redirect(`${origin}/?github_error=not_configured`, {
      status: 302,
      headers: NO_STORE_HEADERS,
    });
  }

  const env = getGitHubEnv();
  const state = generateRandomToken(32);
  const authorizeUrl = buildAuthorizeUrl(
    env.GITHUB_CLIENT_ID,
    env.GITHUB_REDIRECT_URI,
    state,
  );

  const response = NextResponse.redirect(authorizeUrl, {
    status: 302,
    headers: NO_STORE_HEADERS,
  });
  setOAuthStateCookie(response, state, { request });
  return response;
}

/**
 * Dynamic per-user OAuth start: accepts user-supplied GitHub OAuth App credentials
 * in the POST body (never in URL query strings), seals them in a 5-minute HttpOnly
 * AES-256-GCM cookie solely for the callback code exchange, and returns the GitHub
 * authorization URL.
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return errorResponse("Cross-origin request rejected.", 403);
  }

  const body = await readJsonBodyWithLimit(request);
  if (!body.ok) {
    return errorResponse(body.message, body.status);
  }

  const parsed = dynamicOAuthRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("OAuth configuration validation failed.", 400, {
      fields: formatZodIssues(parsed.error),
    });
  }

  const { clientId, clientSecret, redirectUri } = parsed.data;
  const appOrigin = resolveAppOrigin(request);

  if (!isAllowedRedirectOrigin(redirectUri, request)) {
    return errorResponse(
      `Redirect URI origin must match this app (${appOrigin}/api/auth/github/callback).`,
      400,
    );
  }

  const state = generateRandomToken(32);
  const authorizeUrl = buildAuthorizeUrl(clientId, redirectUri, state);

  const response = jsonResponse({ authorizeUrl });
  setOAuthStateCookie(response, state, {
    dynamicCredentials: { clientId, clientSecret, redirectUri },
    request,
  });
  return response;
}
