import { createRepoAndPushManifests } from "@/lib/github/client";
import { GitHubApiError } from "@/lib/github/errors";
import { generateManifests } from "@/lib/k8s/generator";
import {
  formatZodIssues,
  gitHubPushRequestSchema,
} from "@/lib/k8s/validators";
import {
  errorResponse,
  jsonResponse,
  readJsonBodyWithLimit,
  verifySameOrigin,
} from "@/lib/security/http";
import {
  clearGitHubSessionCookie,
  readGitHubSession,
} from "@/lib/security/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return errorResponse("Cross-origin request rejected.", 403);
  }

  const body = await readJsonBodyWithLimit(request);
  if (!body.ok) {
    return errorResponse(body.message, body.status);
  }

  const parsed = gitHubPushRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("Push request validation failed.", 400, {
      fields: formatZodIssues(parsed.error),
    });
  }

  const {
    repositoryName,
    description,
    isPrivate,
    commitMessage,
    secretMode,
    githubToken,
    config,
  } = parsed.data;

  // Dynamic PAT takes precedence when supplied; otherwise use the encrypted OAuth session cookie.
  const usingDirectToken = Boolean(githubToken);
  let token = githubToken ?? "";

  if (!usingDirectToken) {
    const session = await readGitHubSession();
    if (!session) {
      return errorResponse(
        "Enter a GitHub Personal Access Token or connect your GitHub account before pushing manifests.",
        401,
      );
    }
    token = session.accessToken;
  }

  const generated = generateManifests(config, {
    redactSecrets: secretMode === "redact",
  });

  try {
    const pushResult = await createRepoAndPushManifests({
      token,
      repositoryName,
      description,
      isPrivate,
      commitMessage,
      manifests: generated.manifests,
    });

    return jsonResponse(pushResult, 201);
  } catch (error) {
    if (error instanceof GitHubApiError) {
      if (error.status === 401 && usingDirectToken) {
        return errorResponse(
          "GitHub rejected the access token. Verify the token value and ensure it has 'repo' scope.",
          401,
          { code: error.code },
        );
      }

      const response = errorResponse(error.message, error.status, {
        code: error.code,
      });
      if (error.status === 401 && !usingDirectToken) {
        clearGitHubSessionCookie(response, request);
      }
      return response;
    }

    return errorResponse(
      "An unexpected error occurred while pushing manifests to GitHub.",
      500,
    );
  }
}
