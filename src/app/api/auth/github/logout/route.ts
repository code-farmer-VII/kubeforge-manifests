import {
  errorResponse,
  jsonResponse,
  verifySameOrigin,
} from "@/lib/security/http";
import { clearGitHubSessionCookie } from "@/lib/security/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return errorResponse("Cross-origin request rejected.", 403);
  }

  const response = jsonResponse({ ok: true });
  clearGitHubSessionCookie(response, request);
  return response;
}
