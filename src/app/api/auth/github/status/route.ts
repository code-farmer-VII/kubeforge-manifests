import type { GitHubStatusResponse } from "@/types/k8s";
import { isGitHubOAuthConfigured } from "@/lib/env";
import { jsonResponse } from "@/lib/security/http";
import { readGitHubSession } from "@/lib/security/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isGitHubOAuthConfigured();
  const session = await readGitHubSession();

  return jsonResponse<GitHubStatusResponse>({
    configured,
    connected: Boolean(session),
    user: session?.user ?? null,
  });
}
