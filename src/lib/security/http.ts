import { NextResponse } from "next/server";

export const MAX_JSON_BODY_BYTES = 512 * 1024; // 512 KB

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
} as const;

export function jsonResponse<T>(data: T, status = 200): NextResponse<T> {
  return NextResponse.json(data, { status, headers: NO_STORE_HEADERS });
}

export function errorResponse(
  message: string,
  status: number,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    details !== undefined ? { error: message, details } : { error: message },
    { status, headers: NO_STORE_HEADERS },
  );
}

/**
 * Verifies same-origin for state-changing requests to complement SameSite=Lax cookies.
 * Allows requests with no Origin header only when Fetch Metadata confirms same-origin/none
 * or in non-browser server-to-server calls.
 */
export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    const secFetchSite = request.headers.get("sec-fetch-site");
    if (!secFetchSite) return true;
    return secFetchSite === "same-origin" || secFetchSite === "none";
  }

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }

  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (configuredAppUrl) {
    try {
      const allowedUrl = new URL(configuredAppUrl);
      if (originUrl.origin === allowedUrl.origin) {
        return true;
      }
    } catch {
      // Ignore malformed env var and fall through to host header comparison.
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host");
  if (!host) return false;

  return originUrl.host === host;
}

export async function readJsonBodyWithLimit(
  request: Request,
  maxBytes = MAX_JSON_BODY_BYTES,
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; message: string }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return {
      ok: false,
      status: 415,
      message: "Content-Type must be application/json.",
    };
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return {
        ok: false,
        status: 413,
        message: "Request body exceeds the maximum allowed size.",
      };
    }
  }

  const rawText = await request.text();
  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      status: 413,
      message: "Request body exceeds the maximum allowed size.",
    };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return { ok: false, status: 400, message: "Invalid JSON payload." };
  }
}

export function resolveAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fallback to forwarded / host header origin below.
    }
  }

  const reqUrl = new URL(request.url);
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const protocol =
    forwardedProto === "https" || forwardedProto === "http"
      ? `${forwardedProto}:`
      : reqUrl.protocol;

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || request.headers.get("host");
  if (host) {
    try {
      return new URL(`${protocol}//${host}`).origin;
    } catch {
      // Fallback to request.url origin.
    }
  }

  return reqUrl.origin;
}

export function isAllowedRedirectOrigin(
  redirectUri: string,
  request: Request,
): boolean {
  let redirectOrigin: string;
  try {
    redirectOrigin = new URL(redirectUri).origin;
  } catch {
    return false;
  }

  const allowed = new Set<string>([resolveAppOrigin(request)]);
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    // ignore
  }

  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host");
  const protoHeader = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const proto =
    protoHeader === "https" || protoHeader === "http"
      ? `${protoHeader}:`
      : new URL(request.url).protocol;
  if (host) {
    try {
      allowed.add(new URL(`${proto}//${host}`).origin);
    } catch {
      // ignore
    }
  }

  return allowed.has(redirectOrigin);
}

export function sanitizeHeaderFilename(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80);
  return cleaned || "kubeforge-manifests";
}
