import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { GitHubUser } from "@/types/k8s";
import { getSessionSecret } from "@/lib/env";
import { sealPayload, unsealPayload } from "./crypto";

export const GH_SESSION_COOKIE = "kubeforge_gh_session";
export const GH_OAUTH_STATE_COOKIE = "kubeforge_oauth_state";

const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const OAUTH_STATE_TTL_MS = 1000 * 60 * 5; // 5 minutes

export interface GitHubSessionPayload {
  accessToken: string;
  user: GitHubUser;
  issuedAt: number;
  expiresAt: number;
}

export interface DynamicOAuthCredentials {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface OAuthStatePayload {
  state: string;
  dynamicCredentials?: DynamicOAuthCredentials;
  expiresAt: number;
}

function isSecureCookie(request?: Request): boolean {
  if (request) {
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    if (forwardedProto === "https") return true;
    if (forwardedProto === "http") return false;

    const hostHeader =
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      request.headers.get("host") ||
      "";
    const hostname = hostHeader.split(":")[0]?.toLowerCase() ?? "";
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return false;
    }

    try {
      const url = new URL(request.url);
      if (url.protocol === "https:") return true;
      if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
        return false;
      }
    } catch {
      // Fallback to NODE_ENV check below.
    }
  }

  return process.env.NODE_ENV === "production";
}

export function setOAuthStateCookie(
  response: NextResponse,
  state: string,
  options: {
    dynamicCredentials?: DynamicOAuthCredentials;
    request?: Request;
  } = {},
): void {
  const secret = getSessionSecret();
  const payload: OAuthStatePayload = {
    state,
    ...(options.dynamicCredentials
      ? { dynamicCredentials: options.dynamicCredentials }
      : {}),
    expiresAt: Date.now() + OAUTH_STATE_TTL_MS,
  };
  response.cookies.set(GH_OAUTH_STATE_COOKIE, sealPayload(payload, secret), {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(options.request),
    path: "/api/auth/github",
    maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
  });
}

export async function readOAuthStatePayload(): Promise<OAuthStatePayload | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(GH_OAUTH_STATE_COOKIE)?.value;
    if (!raw) return null;

    const payload = unsealPayload<OAuthStatePayload>(raw, getSessionSecret());
    if (!payload || typeof payload.state !== "string") return null;
    if (Date.now() > payload.expiresAt) return null;

    return payload;
  } catch {
    return null;
  }
}

export function clearOAuthStateCookie(
  response: NextResponse,
  request?: Request,
): void {
  response.cookies.set(GH_OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(request),
    path: "/api/auth/github",
    maxAge: 0,
  });
}

export function setGitHubSessionCookie(
  response: NextResponse,
  accessToken: string,
  user: GitHubUser,
  request?: Request,
): void {
  const now = Date.now();
  const payload: GitHubSessionPayload = {
    accessToken,
    user,
    issuedAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  response.cookies.set(GH_SESSION_COOKIE, sealPayload(payload, getSessionSecret()), {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(request),
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function readGitHubSession(): Promise<GitHubSessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(GH_SESSION_COOKIE)?.value;
    if (!raw) return null;

    const payload = unsealPayload<GitHubSessionPayload>(raw, getSessionSecret());
    if (!payload) return null;
    if (
      typeof payload.accessToken !== "string" ||
      !payload.accessToken ||
      !payload.user?.login ||
      Date.now() > payload.expiresAt
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function clearGitHubSessionCookie(
  response: NextResponse,
  request?: Request,
): void {
  response.cookies.set(GH_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(request),
    path: "/",
    maxAge: 0,
  });
}
