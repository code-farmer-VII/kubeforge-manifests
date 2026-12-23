import { KubeForgeStudio } from "@/components/KubeForgeStudio";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  not_configured:
    "GitHub OAuth is not configured on this server. Add the required credentials to .env.local.",
  access_denied: "GitHub authorization was canceled.",
  missing_params: "GitHub callback was missing required authorization parameters.",
  invalid_state:
    "GitHub authorization state verification failed. Please try connecting again.",
  oauth_failed: "Unable to complete GitHub sign-in. Please verify OAuth settings.",
};

interface HomePageProps {
  searchParams: Promise<{
    github?: string | string[];
    github_error?: string | string[];
  }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const ghState = Array.isArray(params.github) ? params.github[0] : params.github;
  const ghError = Array.isArray(params.github_error)
    ? params.github_error[0]
    : params.github_error;

  const initialNotice =
    ghState === "connected"
      ? {
          type: "success" as const,
          message:
            "GitHub account connected. You can now push manifests to a new repository.",
        }
      : ghError
        ? {
            type: "error" as const,
            message:
              OAUTH_ERROR_MESSAGES[ghError] ??
              "GitHub authorization could not be completed.",
          }
        : null;

  return (
    <KubeForgeStudio
      initialNotice={initialNotice}
      openModalInitially={ghState === "connected"}
    />
  );
}
