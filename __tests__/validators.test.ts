import { describe, expect, it } from "vitest";
import { createDefaultConfig } from "@/lib/k8s/defaults";
import {
  dynamicOAuthRequestSchema,
  formatZodIssues,
  gitHubPushRequestSchema,
  kubeForgeConfigSchema,
  parseCpuMillicores,
  parseMemoryBytes,
} from "@/lib/k8s/validators";

describe("Kubernetes quantity parsers", () => {
  it("parses CPU millicores, decimals, and integers", () => {
    expect(parseCpuMillicores("100m")).toBe(100);
    expect(parseCpuMillicores("0.5")).toBe(500);
    expect(parseCpuMillicores("2")).toBe(2000);
    expect(parseCpuMillicores("abc")).toBeNull();
    expect(parseCpuMillicores("")).toBeNull();
  });

  it("parses SI and binary IEC memory quantities", () => {
    expect(parseMemoryBytes("128Mi")).toBe(128 * 1024 ** 2);
    expect(parseMemoryBytes("1Gi")).toBe(1024 ** 3);
    expect(parseMemoryBytes("500M")).toBe(500 * 1e6);
    expect(parseMemoryBytes("1024")).toBe(1024);
    expect(parseMemoryBytes("12Xb")).toBeNull();
  });
});

describe("kubeForgeConfigSchema", () => {
  it("accepts the default configuration", () => {
    const result = kubeForgeConfigSchema.safeParse(createDefaultConfig());
    expect(result.success).toBe(true);
  });

  it("rejects uppercase DNS-1123 names and spaces", () => {
    const cfg = createDefaultConfig();
    cfg.deployment.name = "My_App";
    cfg.deployment.namespace = "Bad NS";

    const result = kubeForgeConfigSchema.safeParse(cfg);
    expect(result.success).toBe(false);
    if (!result.success) {
      const issues = formatZodIssues(result.error);
      expect(issues["deployment.name"]).toBeDefined();
      expect(issues["deployment.namespace"]).toBeDefined();
    }
  });

  it("rejects resource requests exceeding limits", () => {
    const cfg = createDefaultConfig();
    cfg.deployment.resources.cpuRequest = "2";
    cfg.deployment.resources.cpuLimit = "500m";
    cfg.deployment.resources.memoryRequest = "2Gi";
    cfg.deployment.resources.memoryLimit = "512Mi";

    const result = kubeForgeConfigSchema.safeParse(cfg);
    expect(result.success).toBe(false);
    if (!result.success) {
      const issues = formatZodIssues(result.error);
      expect(issues["deployment.resources.cpuRequest"]).toMatch(/CPU request/i);
      expect(issues["deployment.resources.memoryRequest"]).toMatch(/Memory request/i);
    }
  });

  it("rejects runAsUser 0 when runAsNonRoot is enabled", () => {
    const cfg = createDefaultConfig();
    cfg.deployment.securityContext.runAsNonRoot = true;
    cfg.deployment.securityContext.runAsUser = 0;

    const result = kubeForgeConfigSchema.safeParse(cfg);
    expect(result.success).toBe(false);
  });

  it("enforces Service enabled and matching port when Ingress is enabled", () => {
    const cfg = createDefaultConfig();
    cfg.ingress.rules[0]!.paths[0]!.servicePort = 9999;

    let result = kubeForgeConfigSchema.safeParse(cfg);
    expect(result.success).toBe(false);

    cfg.service.enabled = false;
    result = kubeForgeConfigSchema.safeParse(cfg);
    expect(result.success).toBe(false);
  });

  it("prevents colliding ConfigMap and Secret volume mount paths", () => {
    const cfg = createDefaultConfig();
    cfg.configMap.mountAsVolume = true;
    cfg.configMap.mountPath = "/etc/app";
    cfg.secret.mountAsVolume = true;
    cfg.secret.mountPath = "/etc/app/";

    const result = kubeForgeConfigSchema.safeParse(cfg);
    expect(result.success).toBe(false);
  });

  it("rejects invalid envVar keyRef pointing to non-existent key", () => {
    const cfg = createDefaultConfig();
    cfg.deployment.envVars.push({
      id: "e2",
      name: "MISSING_REF",
      source: "configMapKeyRef",
      value: "",
      refKey: "NO_SUCH_KEY",
    });

    const result = kubeForgeConfigSchema.safeParse(cfg);
    expect(result.success).toBe(false);
  });

  it("validates GitHub repository names strictly", () => {
    const cfg = createDefaultConfig();
    expect(
      gitHubPushRequestSchema.safeParse({
        repositoryName: "my-app-k8s",
        description: "Manifests",
        isPrivate: true,
        commitMessage: "feat: initial manifests",
        secretMode: "redact",
        config: cfg,
      }).success,
    ).toBe(true);

    expect(
      gitHubPushRequestSchema.safeParse({
        repositoryName: "../escape.git",
        config: cfg,
      }).success,
    ).toBe(false);
  });

  it("accepts optional dynamic GitHub token and rejects whitespace", () => {
    const cfg = createDefaultConfig();
    expect(
      gitHubPushRequestSchema.safeParse({
        repositoryName: "my-app-k8s",
        githubToken: "ghp_1234567890abcdef",
        config: cfg,
      }).success,
    ).toBe(true);

    expect(
      gitHubPushRequestSchema.safeParse({
        repositoryName: "my-app-k8s",
        githubToken: "ghp bad token",
        config: cfg,
      }).success,
    ).toBe(false);
  });

  it("validates dynamic OAuth App credentials and callback path", () => {
    expect(
      dynamicOAuthRequestSchema.safeParse({
        clientId: "Iv1.abcdef123456",
        clientSecret: "super-secret-value",
        redirectUri: "https://kubeforge.example.com/api/auth/github/callback",
      }).success,
    ).toBe(true);

    expect(
      dynamicOAuthRequestSchema.safeParse({
        clientId: "Iv1.abcdef123456",
        clientSecret: "super-secret-value",
        redirectUri: "https://evil.example.com/wrong-path",
      }).success,
    ).toBe(false);

    expect(
      dynamicOAuthRequestSchema.safeParse({
        clientId: "Iv1.abcdef123456",
        clientSecret: "super-secret-value",
        redirectUri: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });
});
