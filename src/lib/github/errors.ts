export class GitHubApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = "GITHUB_API_ERROR") {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
    this.code = code;
  }
}

export function mapGitHubHttpError(
  status: number,
  body: unknown,
  fallbackMessage: string,
): GitHubApiError {
  const apiMessage =
    body &&
    typeof body === "object" &&
    "message" in body &&
    typeof (body as { message?: unknown }).message === "string"
      ? (body as { message: string }).message
      : undefined;

  if (status === 401) {
    return new GitHubApiError(
      "Your GitHub session has expired or was revoked. Please reconnect GitHub.",
      401,
      "GITHUB_UNAUTHORIZED",
    );
  }

  if (status === 403) {
    if (apiMessage?.toLowerCase().includes("rate limit")) {
      return new GitHubApiError(
        "GitHub API rate limit reached. Please wait a moment and try again.",
        429,
        "GITHUB_RATE_LIMITED",
      );
    }
    return new GitHubApiError(
      "GitHub denied permission for this action. Verify OAuth repo access and try again.",
      403,
      "GITHUB_FORBIDDEN",
    );
  }

  if (status === 422) {
    const errors =
      body &&
      typeof body === "object" &&
      "errors" in body &&
      Array.isArray((body as { errors?: unknown }).errors)
        ? (body as { errors: Array<{ message?: string }> }).errors
        : [];
    const detail = errors.map((e) => e.message).find(Boolean) ?? apiMessage;
    if (detail?.toLowerCase().includes("already exists")) {
      return new GitHubApiError(
        "A repository with that name already exists on your GitHub account.",
        409,
        "REPO_ALREADY_EXISTS",
      );
    }
    return new GitHubApiError(
      detail ? `GitHub rejected the request: ${detail}` : fallbackMessage,
      422,
      "GITHUB_VALIDATION_FAILED",
    );
  }

  return new GitHubApiError(
    apiMessage ? `${fallbackMessage} (${apiMessage})` : fallbackMessage,
    status >= 400 && status < 600 ? status : 502,
    "GITHUB_API_ERROR",
  );
}
