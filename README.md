# KubeForge — Kubernetes Manifest Generator

A production-ready Next.js (App Router + TypeScript) platform for generating validated Kubernetes YAML manifests (`Deployment`, `Service`, `ConfigMap`, `Secret`, and `Ingress`), downloading them as a ZIP archive, or creating a new GitHub repository and pushing them in a single atomic commit.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the complete architecture, module layout, and security design.

## Features

- **Structured Configuration UI**: Configure Deployment metadata, container image, pull policy, replicas, rollout strategy, ports, environment variables (`value`, `configMapKeyRef`, `secretKeyRef`), CPU/memory requests & limits, liveness/readiness probes, security context, Service, ConfigMap, Secret, and Ingress.
- **Live Validated YAML Preview**: Instant syntax-highlighted preview per file or combined (`---` separated), copy to clipboard, single-file download, and operational best-practice advisories.
- **ZIP Export**: Server-side validated, allowlisted DEFLATE ZIP package containing only enabled manifests.
- **Open Multi-User GitHub Push (Zero `.env` Required)**: Any user from any organization can click **Push to GitHub** and provide credentials dynamically:
  - **Access Token (Default)**: Enter a GitHub Personal Access Token (`repo` scope), repository name, description, visibility (private by default), and commit message. The token is used for that single push request only and is never stored.
  - **OAuth App (Dynamic)**: Enter your own GitHub OAuth App Client ID, Client Secret, and Callback URL dynamically at runtime. Credentials are sealed in a 5-minute `HttpOnly` AES-256-GCM cookie strictly for the OAuth handshake and immediately discarded after connecting.
  - **Optional Server-Wide OAuth**: Operators who prefer one-click OAuth for all visitors can still configure `.env.local` from `.env.example`.
- **Zero Persistence of Secrets**: All configuration state, tokens, and Secret entries stay strictly in browser memory (or a short-lived encrypted `HttpOnly` session cookie for OAuth).

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Manifest generation, live preview, ZIP export, and GitHub push (via dynamic Access Token or dynamic OAuth App) all work immediately with zero environment configuration.

### Optional: Server-Wide One-Click GitHub OAuth

If you want visitors to connect with a single button instead of entering their own token or OAuth App credentials:

1. Create a GitHub OAuth App at <https://github.com/settings/developers>.
   - Set **Authorization callback URL** to `http://localhost:3000/api/auth/github/callback`.
2. Copy `.env.example` to `.env.local` and fill in:
   - `GITHUB_CLIENT_ID`
   - `GITHUB_CLIENT_SECRET`
   - `GITHUB_REDIRECT_URI`
   - `SESSION_SECRET` (generate via `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`)
3. Restart the dev/production server.

## Verification Scripts

```bash
npm test         # Run unit tests (Vitest)
npm run typecheck # Run TypeScript strict typecheck
npm run lint     # Run ESLint
npm run build    # Production Next.js build
```
