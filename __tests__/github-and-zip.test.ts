import JSZip from "jszip";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRepoAndPushManifests } from "@/lib/github/client";
import { createDefaultConfig } from "@/lib/k8s/defaults";
import { generateManifests } from "@/lib/k8s/generator";
import { createManifestsZip } from "@/lib/k8s/zip";

describe("ZIP archive builder", () => {
  it("packages all enabled manifests cleanly at the archive root", async () => {
    const generated = generateManifests(createDefaultConfig());
    const bytes = await createManifestsZip(generated.manifests);

    const zip = await JSZip.loadAsync(bytes);
    const names = Object.keys(zip.files).sort();
    expect(names).toEqual([
      "configmap.yaml",
      "deployment.yaml",
      "ingress.yaml",
      "secret.yaml",
      "service.yaml",
    ]);

    const deploymentYaml = await zip.file("deployment.yaml")!.async("string");
    expect(deploymentYaml).toContain("kind: Deployment");
  });

  it("rejects disallowed manifest filenames", async () => {
    await expect(
      createManifestsZip([
        {
          filename: "../evil.yaml" as never,
          kind: "Deployment",
          name: "x",
          namespace: "default",
          yaml: "foo: bar",
        },
      ]),
    ).rejects.toThrow(/Disallowed manifest filename/);
  });
});

describe("GitHub client atomic push", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a repo and commits all manifests atomically via Git Data API", async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        calls.push({ url, method, body });

        if (url.endsWith("/user/repos") && method === "POST") {
          return new Response(
            JSON.stringify({
              full_name: "octocat/web-api-k8s",
              html_url: "https://github.com/octocat/web-api-k8s",
              default_branch: "main",
              owner: { login: "octocat" },
              name: "web-api-k8s",
            }),
            { status: 201 },
          );
        }

        if (url.includes("/git/ref/heads/main") && method === "GET") {
          return new Response(JSON.stringify({ object: { sha: "base-commit-sha" } }), {
            status: 200,
          });
        }

        if (url.includes("/git/commits/base-commit-sha") && method === "GET") {
          return new Response(
            JSON.stringify({ sha: "base-commit-sha", tree: { sha: "base-tree-sha" } }),
            { status: 200 },
          );
        }

        if (url.endsWith("/git/blobs") && method === "POST") {
          return new Response(JSON.stringify({ sha: `blob-${calls.length}` }), {
            status: 201,
          });
        }

        if (url.endsWith("/git/trees") && method === "POST") {
          return new Response(JSON.stringify({ sha: "new-tree-sha" }), { status: 201 });
        }

        if (url.endsWith("/git/commits") && method === "POST") {
          return new Response(
            JSON.stringify({ sha: "new-commit-sha", tree: { sha: "new-tree-sha" } }),
            { status: 201 },
          );
        }

        if (url.includes("/git/refs/heads/main") && method === "PATCH") {
          return new Response(JSON.stringify({ object: { sha: "new-commit-sha" } }), {
            status: 200,
          });
        }

        return new Response("Not found", { status: 404 });
      }),
    );

    const manifests = generateManifests(createDefaultConfig(), {
      redactSecrets: true,
    }).manifests;

    const result = await createRepoAndPushManifests({
      token: "gho_test",
      repositoryName: "web-api-k8s",
      description: "K8s manifests",
      isPrivate: true,
      commitMessage: "feat: initial manifests",
      manifests,
    });

    expect(result.repoFullName).toBe("octocat/web-api-k8s");
    expect(result.commitSha).toBe("new-commit-sha");
    expect(result.commitUrl).toBe(
      "https://github.com/octocat/web-api-k8s/commit/new-commit-sha",
    );
    expect(result.files).toEqual(manifests.map((m) => m.filename));

    const createRepoCall = calls.find((c) => c.url.endsWith("/user/repos"));
    expect(createRepoCall?.body).toMatchObject({
      name: "web-api-k8s",
      private: true,
      auto_init: true,
    });

    const treeCall = calls.find((c) => c.url.endsWith("/git/trees"));
    expect((treeCall?.body as { tree: unknown[] }).tree).toHaveLength(
      manifests.length,
    );
  });

  it("maps 409/422 repository already exists cleanly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            message: "Repository creation failed.",
            errors: [{ message: "name already exists on this account" }],
          }),
          { status: 422 },
        ),
      ),
    );

    const manifests = generateManifests(createDefaultConfig()).manifests;
    await expect(
      createRepoAndPushManifests({
        token: "gho_test",
        repositoryName: "existing-repo",
        description: "",
        isPrivate: true,
        commitMessage: "init",
        manifests,
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: "REPO_ALREADY_EXISTS",
    });
  });
});
