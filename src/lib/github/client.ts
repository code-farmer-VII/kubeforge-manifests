import type {
  GeneratedManifest,
  GitHubPushResponse,
  GitHubUser,
  ManifestFilename,
} from "@/types/k8s";
import { ALLOWED_MANIFEST_FILENAMES } from "@/lib/k8s/zip";
import { GitHubApiError, mapGitHubHttpError } from "./errors";

const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_API_VERSION = "2022-11-28";
const REQUEST_TIMEOUT_MS = 15_000;

interface GitHubRepoApiResponse {
  full_name: string;
  html_url: string;
  default_branch: string;
  owner: { login: string };
  name: string;
}

interface GitHubUserApiResponse {
  login: string;
  name: string | null;
  avatar_url: string;
}

interface GitHubRefApiResponse {
  object: { sha: string };
}

interface GitHubCommitApiResponse {
  sha: string;
  tree: { sha: string };
  html_url?: string;
}

interface GitHubBlobApiResponse {
  sha: string;
}

interface GitHubTreeApiResponse {
  sha: string;
}

function buildHeaders(token: string): Record<string, string> {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": GITHUB_API_VERSION,
    "User-Agent": "KubeForge-Manifest-Generator",
    "Content-Type": "application/json",
  };
}

async function githubFetch<T>(
  path: string,
  token: string,
  init: RequestInit,
  errorMessage: string,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${GITHUB_API_BASE}${path}`, {
      ...init,
      headers: {
        ...buildHeaders(token),
        ...(init.headers as Record<string, string> | undefined),
      },
      signal: controller.signal,
      cache: "no-store",
    });

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      throw mapGitHubHttpError(response.status, parsed, errorMessage);
    }

    return parsed as T;
  } catch (error) {
    if (error instanceof GitHubApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new GitHubApiError(
        "Request to GitHub timed out. Please try again.",
        504,
        "GITHUB_TIMEOUT",
      );
    }
    throw new GitHubApiError(
      "Unable to reach GitHub API. Please check network connectivity and try again.",
      502,
      "GITHUB_NETWORK_ERROR",
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function exchangeOAuthCode(params: {
  clientId: string;
  clientSecret: string;
  code: string;
  redirectUri: string;
}): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "KubeForge-Manifest-Generator",
      },
      body: JSON.stringify({
        client_id: params.clientId,
        client_secret: params.clientSecret,
        code: params.code,
        redirect_uri: params.redirectUri,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new GitHubApiError(
        "Failed to exchange GitHub authorization code.",
        502,
        "GITHUB_OAUTH_EXCHANGE_FAILED",
      );
    }

    const data = (await response.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!data.access_token) {
      throw new GitHubApiError(
        data.error_description || "GitHub did not return an access token.",
        401,
        "GITHUB_OAUTH_NO_TOKEN",
      );
    }

    return data.access_token;
  } catch (error) {
    if (error instanceof GitHubApiError) throw error;
    throw new GitHubApiError(
      "Unable to complete GitHub OAuth exchange.",
      502,
      "GITHUB_OAUTH_NETWORK_ERROR",
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchGitHubUser(token: string): Promise<GitHubUser> {
  const data = await githubFetch<GitHubUserApiResponse>(
    "/user",
    token,
    { method: "GET" },
    "Failed to fetch GitHub user profile.",
  );

  return {
    login: data.login,
    name: data.name ?? null,
    avatarUrl: data.avatar_url,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchBranchRefWithRetry(
  owner: string,
  repo: string,
  branch: string,
  token: string,
): Promise<GitHubRefApiResponse> {
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);
  const encodedBranch = encodeURIComponent(branch);
  const maxAttempts = 5;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await githubFetch<GitHubRefApiResponse>(
        `/repos/${encodedOwner}/${encodedRepo}/git/ref/heads/${encodedBranch}`,
        token,
        { method: "GET" },
        "Failed to read default branch from new repository.",
      );
    } catch (error) {
      const isTransient =
        error instanceof GitHubApiError &&
        (error.status === 404 || error.status === 409);
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      await sleep(350 * attempt);
    }
  }

  throw new GitHubApiError(
    "Repository was created but its default branch was not ready in time.",
    502,
    "GITHUB_BRANCH_NOT_READY",
  );
}

/**
 * Creates a new GitHub repository and pushes all generated manifests in one atomic commit
 * using the GitHub Git Data API (blobs -> tree -> commit -> update ref).
 */
export async function createRepoAndPushManifests(params: {
  token: string;
  repositoryName: string;
  description: string;
  isPrivate: boolean;
  commitMessage: string;
  manifests: GeneratedManifest[];
}): Promise<GitHubPushResponse> {
  const { token, repositoryName, description, isPrivate, commitMessage, manifests } =
    params;

  if (manifests.length === 0) {
    throw new GitHubApiError("No manifests to push.", 400, "NO_MANIFESTS");
  }

  for (const manifest of manifests) {
    if (!ALLOWED_MANIFEST_FILENAMES.has(manifest.filename)) {
      throw new GitHubApiError(
        `Invalid manifest filename: ${manifest.filename}`,
        400,
        "INVALID_FILENAME",
      );
    }
  }

  // 1. Create the repository initialized with an empty default branch commit.
  const repo = await githubFetch<GitHubRepoApiResponse>(
    "/user/repos",
    token,
    {
      method: "POST",
      body: JSON.stringify({
        name: repositoryName,
        description,
        private: isPrivate,
        auto_init: true,
      }),
    },
    "Failed to create GitHub repository.",
  );

  const owner = repo.owner.login;
  const repoName = repo.name;
  const branch = repo.default_branch || "main";
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repoName);
  const encodedBranch = encodeURIComponent(branch);

  // 2. Fetch the initial commit SHA (retry briefly for eventual consistency).
  const ref = await fetchBranchRefWithRetry(owner, repoName, branch, token);
  const baseCommitSha = ref.object.sha;

  const baseCommit = await githubFetch<GitHubCommitApiResponse>(
    `/repos/${encodedOwner}/${encodedRepo}/git/commits/${encodeURIComponent(baseCommitSha)}`,
    token,
    { method: "GET" },
    "Failed to read initial commit metadata.",
  );

  // 3. Create Git blobs for each manifest file.
  const treeEntries = await Promise.all(
    manifests.map(async (manifest) => {
      const blob = await githubFetch<GitHubBlobApiResponse>(
        `/repos/${encodedOwner}/${encodedRepo}/git/blobs`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            content: manifest.yaml,
            encoding: "utf-8",
          }),
        },
        `Failed to upload ${manifest.filename} to GitHub.`,
      );

      return {
        path: manifest.filename,
        mode: "100644" as const,
        type: "blob" as const,
        sha: blob.sha,
      };
    }),
  );

  // 4. Create a new Git tree on top of the initial commit's tree.
  const tree = await githubFetch<GitHubTreeApiResponse>(
    `/repos/${encodedOwner}/${encodedRepo}/git/trees`,
    token,
    {
      method: "POST",
      body: JSON.stringify({
        base_tree: baseCommit.tree.sha,
        tree: treeEntries,
      }),
    },
    "Failed to construct Git tree on GitHub.",
  );

  // 5. Create a single atomic commit containing all manifests.
  const commit = await githubFetch<GitHubCommitApiResponse>(
    `/repos/${encodedOwner}/${encodedRepo}/git/commits`,
    token,
    {
      method: "POST",
      body: JSON.stringify({
        message: commitMessage,
        tree: tree.sha,
        parents: [baseCommitSha],
      }),
    },
    "Failed to create commit on GitHub.",
  );

  // 6. Fast-forward the default branch ref to the new commit.
  await githubFetch<GitHubRefApiResponse>(
    `/repos/${encodedOwner}/${encodedRepo}/git/refs/heads/${encodedBranch}`,
    token,
    {
      method: "PATCH",
      body: JSON.stringify({
        sha: commit.sha,
        force: false,
      }),
    },
    "Failed to update repository branch reference.",
  );

  return {
    repoFullName: repo.full_name,
    htmlUrl: repo.html_url,
    branch,
    commitSha: commit.sha,
    commitUrl: `${repo.html_url}/commit/${commit.sha}`,
    files: manifests.map((m) => m.filename as ManifestFilename),
  };
}
