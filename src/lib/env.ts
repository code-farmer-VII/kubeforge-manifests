import { randomBytes } from "node:crypto";
import { z } from "zod";

const githubEnvSchema = z.object({
  GITHUB_CLIENT_ID: z.string().min(1, "GITHUB_CLIENT_ID is required"),
  GITHUB_CLIENT_SECRET: z.string().min(1, "GITHUB_CLIENT_SECRET is required"),
  GITHUB_REDIRECT_URI: z
    .string()
    .url("GITHUB_REDIRECT_URI must be a valid URL"),
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET must be at least 32 characters"),
});

export type GitHubEnv = z.infer<typeof githubEnvSchema>;

declare global {
  var __kubeforgeEphemeralSessionSecret: string | undefined;
}

export function isGitHubOAuthConfigured(): boolean {
  return githubEnvSchema.safeParse({
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
    GITHUB_REDIRECT_URI: process.env.GITHUB_REDIRECT_URI,
    SESSION_SECRET: process.env.SESSION_SECRET,
  }).success;
}

export function getGitHubEnv(): GitHubEnv {
  return githubEnvSchema.parse({
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
    GITHUB_REDIRECT_URI: process.env.GITHUB_REDIRECT_URI,
    SESSION_SECRET: process.env.SESSION_SECRET,
  });
}

/**
 * Returns SESSION_SECRET from the environment when configured (>= 32 chars).
 * Otherwise generates a cryptographically strong ephemeral key per server process
 * so dynamic OAuth works out of the box without static .env configuration.
 * Multi-instance production deployments should set SESSION_SECRET explicitly.
 */
export function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET ?? "";
  if (configured.length >= 32) {
    return configured;
  }

  if (!globalThis.__kubeforgeEphemeralSessionSecret) {
    globalThis.__kubeforgeEphemeralSessionSecret = randomBytes(32).toString("base64url");
  }

  return globalThis.__kubeforgeEphemeralSessionSecret;
}
