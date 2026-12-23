# KubeForge — Architecture & Security Design

## 1. System Overview

**KubeForge** is a full-stack Next.js (App Router + TypeScript) platform that transforms structured Kubernetes configuration inputs into production-ready YAML manifests (`Deployment`, `Service`, `ConfigMap`, `Secret`, and `Ingress`). Users can inspect the live generated YAML, download all manifests as a ZIP archive, or connect their GitHub account via OAuth to create a new repository and commit the generated manifests atomically.

No database is required or introduced. All Kubernetes configuration state—including sensitive `Secret` entries—lives strictly in client memory during the active editing session and is transmitted over HTTPS only when the user explicitly requests server-side ZIP generation or a GitHub push.

### Core Functional Scope
- Structured configuration UI for `Deployment` (metadata, container image, replicas, strategy, ports, env vars, `envFrom`, resource requests/limits, health probes, security context), `Service`, `ConfigMap`, `Secret`, and `Ingress`.
- Deterministic generation of Kubernetes YAML manifests (`apps/v1`, `v1`, `networking.k8s.io/v1`).
- Live multi-file and combined YAML preview with safe syntax highlighting, copy, and single-file download.
- ZIP archive export containing only the enabled, validated YAML manifests.
- GitHub OAuth account connection, new repository creation (private by default), and atomic multi-file commit via the GitHub Git Data API.

---

## 2. High-Level Architecture

```mermaid
flowchart LR
    Browser["Next.js Client UI\n(In-Memory State + Live YAML Preview)"]
    Core["Shared Domain Engine\n(src/lib/k8s: Zod + Builders + YAML)"]
    ZipAPI["POST /api/manifests/zip"]
    GenAPI["POST /api/manifests/generate"]
    AuthAPI["/api/auth/github/*\n(login, callback, status, logout)"]
    PushAPI["POST /api/github/push"]
    Cookie["Encrypted HttpOnly Cookie\n(AES-256-GCM Session Token)"]
    GitHub["GitHub OAuth & REST API\n(Repo Create + Git Data Commit)"]

    Browser -->|"Pure deterministic call"| Core
    Browser -->|"POST config"| GenAPI
    Browser -->|"POST config"| ZipAPI
    GenAPI --> Core
    ZipAPI --> Core
    Browser -->|"OAuth flow"| AuthAPI
    AuthAPI <-->|"Set / Verify / Clear"| Cookie
    AuthAPI <-->|"Code exchange & user info"| GitHub
    Browser -->|"POST repo options + config"| PushAPI
    PushAPI -->|"Decrypt token"| Cookie
    PushAPI -->|"Re-validate & regenerate YAML"| Core
    PushAPI -->|"Create repo + atomic commit"| GitHub
```

### Design Principles
1. **Single Source of Truth (`src/lib/k8s`)**: Validation schemas (`zod`) and pure YAML builders live in a framework-agnostic TypeScript module shared by the React UI (instant live preview) and Next.js Route Handlers (authoritative server-side generation for ZIP and GitHub push). The server never trusts client-submitted raw YAML or filenames.
2. **Modular Resource Builders**: Each Kubernetes kind (`deployment`, `service`, `configmap`, `secret`, `ingress`) has its own isolated builder file under `src/lib/k8s/builders/`, orchestrated by `generator.ts`. Adding or maintaining a field stays localized and testable.
3. **Stateless Server & Zero Secret Persistence**: There is no database, Redis, or `localStorage` persistence of user manifests or `Secret` values.
4. **Defense-in-Depth**: Every external boundary validates inputs, enforces same-origin checks on state-changing routes, encrypts OAuth tokens at rest inside `HttpOnly` cookies, and neutralizes XSS via pure React JSX rendering.

---

## 3. Module Layout

```text
src/
├── app/
│   ├── layout.tsx                   # Root layout, metadata, typography
│   ├── globals.css                  # Design tokens and Tailwind v4 styles
│   ├── page.tsx                     # KubeForge workspace shell
│   └── api/
│       ├── manifests/
│       │   ├── generate/route.ts    # Authoritative validation + YAML generation
│       │   └── zip/route.ts         # Server-side DEFLATE ZIP streaming
│       ├── auth/github/
│       │   ├── login/route.ts       # CSRF state cookie + OAuth authorize redirect
│       │   ├── callback/route.ts    # State verification, code exchange, sealed cookie
│       │   ├── status/route.ts      # Safe user profile readout (never exposes token)
│       │   └── logout/route.ts      # Cookie invalidation
│       └── github/
│           └── push/route.ts        # Repo creation + atomic multi-file commit
├── types/
│   └── k8s.ts                       # Shared domain and API contracts
├── lib/
│   ├── env.ts                       # Lazy, validated server env access
│   ├── security/
│   │   ├── crypto.ts                # AES-256-GCM sealing + timing-safe comparison
│   │   ├── session.ts               # HttpOnly session & OAuth state cookie helpers
│   │   └── http.ts                  # Same-origin guard, payload limit, no-store errors
│   ├── k8s/
│   │   ├── defaults.ts              # Safe defaults and blank starter configuration
│   │   ├── validators.ts            # DNS-1123, quantity parsing, cross-field Zod rules
│   │   ├── builders/                # One pure builder per Kubernetes manifest kind
│   │   ├── generator.ts             # Orchestrator + best-practice lint warnings
│   │   └── zip.ts                   # JSZip packaging with allowlisted filenames
│   └── github/
│       ├── client.ts                # Typed GitHub REST API wrapper (fetch + timeouts)
│       └── errors.ts                # Structured GitHub API error mapping
├── hooks/
│   └── useKubeForge.ts              # Client state controller & live generation hook
└── components/
    ├── Header.tsx
    ├── ConfigTabs.tsx
    ├── forms/                       # Dedicated editors per resource section
    ├── preview/                     # Safe JSX YAML syntax highlighter & viewer
    ├── export/                      # GitHub repository creation & push modal
    └── ui/                          # Reusable accessible primitives
```

---

## 4. Security Architecture

| Threat | Mitigation |
| --- | --- |
| **OAuth CSRF** | `login` creates a random 32-byte `state`, seals it in a 5-minute `HttpOnly` cookie, and `callback` verifies it with constant-time comparison before exchanging the code. |
| **GitHub Token Leakage (XSS)** | The OAuth access token is encrypted with **AES-256-GCM** using a server-only `SESSION_SECRET` (`>= 32` chars) and stored strictly in an `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookie. No endpoint ever returns the raw token to the browser. |
| **Open Redirect on OAuth Callback** | Callback redirects only to hardcoded internal paths (`/?github=connected` or `/?github_error=<code>`) with allowlisted error codes. |
| **Cross-Site Request Forgery (API)** | State-changing `POST` endpoints verify `Origin` matches the server host (plus `SameSite=Lax` cookies). |
| **Accidental Secret Exposure to Git** | Kubernetes `Secret` `data` is base64-encoded (**not encrypted**). KubeForge defaults new GitHub repositories to **private**, warns clearly in the UI, and defaults the GitHub push modal to **redacted placeholders** (`REPLACE_WITH_SECRET`) for public repositories (selectable for private repositories). |
| **Client Tampering / Path Traversal** | `/api/manifests/zip` and `/api/github/push` ignore raw YAML from the client, re-validate `KubeForgeConfig` with Zod, regenerate manifests server-side, and enforce allowlisted manifest filenames (`deployment.yaml`, `service.yaml`, `configmap.yaml`, `secret.yaml`, `ingress.yaml`). |
| **XSS in YAML Preview** | `YamlHighlighter` renders pure React JSX spans—never `dangerouslySetInnerHTML`. |
| **Resource Exhaustion / DoS** | API routes enforce a strict JSON body size cap (512 KB), bounded upstream GitHub timeouts (15s), bounded collection sizes, and `Cache-Control: no-store`. |
| **Browser Security Headers** | `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and a restrictive `Content-Security-Policy`. |

---

## 5. GitHub Integration Flow

KubeForge supports **open, zero-config multi-user GitHub pushing** as well as optional server-wide OAuth:

1. **Dynamic Personal Access Token (Default)**: The user enters a GitHub PAT (`repo` scope), repository name, description, visibility (private by default), commit message, and Secret handling mode directly in the modal. `POST /api/github/push` validates the request, uses the token for that single request to create the repository and push all manifests atomically via the Git Data API, and discards the token immediately—never storing it on disk, in cookies, or in `localStorage`.
2. **Dynamic Per-User OAuth App**: Any user or organization can supply their own `clientId`, `clientSecret`, and `redirectUri` dynamically via `POST /api/auth/github/login` (never in URL query strings). The server validates that `redirectUri` matches the app origin and `/api/auth/github/callback`, seals the credentials alongside the CSRF `state` inside a 5-minute AES-256-GCM `HttpOnly` cookie, and immediately discards the cookie (including `clientSecret`) upon completing token exchange in `GET /api/auth/github/callback`.
3. **Optional Server-Wide OAuth (`.env.local`)**: Operators deploying a shared instance can still configure `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_REDIRECT_URI`, and `SESSION_SECRET` for one-click `GET /api/auth/github/login` sign-in.

When `SESSION_SECRET` is omitted in `.env.local`, `getSessionSecret()` generates a cryptographically secure ephemeral 32-byte key in server memory so dynamic OAuth works out of the box on single-instance deployments. Multi-instance production deployments should set `SESSION_SECRET` explicitly so encrypted session cookies validate across all instances.

### Environment Variables (All Optional)

See [`.env.example`](.env.example):
- `GITHUB_CLIENT_ID` — Optional shared GitHub OAuth App Client ID.
- `GITHUB_CLIENT_SECRET` — Optional shared GitHub OAuth App Client Secret.
- `GITHUB_REDIRECT_URI` — Registered callback URL for the shared OAuth App.
- `SESSION_SECRET` — Server-only secret (`>= 32` characters) used to derive the AES-256-GCM key via SHA-256 (ephemeral in-memory key generated automatically if unset).
- `NEXT_PUBLIC_APP_URL` — Public origin used for strict same-origin and OAuth redirect URI validation behind reverse proxies.

---

## 6. Key Validation & Manifest Rules

- **DNS-1123 Subdomain/Label Validation**: Enforced on `namespace`, `deployment.name`, `service.name`, `configMap.name`, `secret.name`, `ingress.name`, `serviceAccountName`, and `imagePullSecrets`.
- **Kubernetes Quantities**: CPU (`100m`, `0.5`, `2`) and Memory (`128Mi`, `1Gi`, `512M`, etc.) are parsed into canonical comparable units so the validator guarantees `requests <= limits` for both CPU and Memory.
- **Cross-Resource Integrity**:
  - `Service` selector labels always match `Deployment` pod template labels (`app.kubernetes.io/name` and `app.kubernetes.io/instance`).
  - `Ingress` routes automatically bind to the configured `Service` name and port, emitting a validation error or warning if `Ingress` is enabled while `Service` is disabled.
  - Explicit `ConfigMap` / `Secret` key references are verified against defined keys when the corresponding resource is enabled.
- **Deterministic Ordering & Recommended Labels**: Standard Kubernetes recommended labels (`app.kubernetes.io/name`, `app.kubernetes.io/instance`, `app.kubernetes.io/managed-by: kubeforge`) are applied consistently, and YAML keys are serialized deterministically without extraneous `null`/`undefined` noise.
