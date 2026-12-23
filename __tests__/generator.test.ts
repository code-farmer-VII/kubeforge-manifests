import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { REDACTED_SECRET_PLACEHOLDER } from "@/lib/k8s/builders/secret";
import { createDefaultConfig } from "@/lib/k8s/defaults";
import { generateManifests } from "@/lib/k8s/generator";

describe("generateManifests", () => {
  it("generates all five valid Kubernetes manifests with matching selectors", () => {
    const cfg = createDefaultConfig();
    const result = generateManifests(cfg);

    expect(result.manifests.map((m) => m.filename)).toEqual([
      "configmap.yaml",
      "secret.yaml",
      "deployment.yaml",
      "service.yaml",
      "ingress.yaml",
    ]);

    const deployment = parse(
      result.manifests.find((m) => m.filename === "deployment.yaml")!.yaml,
    );
    const service = parse(
      result.manifests.find((m) => m.filename === "service.yaml")!.yaml,
    );
    const ingress = parse(
      result.manifests.find((m) => m.filename === "ingress.yaml")!.yaml,
    );

    expect(deployment.apiVersion).toBe("apps/v1");
    expect(deployment.kind).toBe("Deployment");
    expect(service.spec.selector).toEqual(deployment.spec.selector.matchLabels);
    expect(ingress.spec.rules[0].http.paths[0].backend.service.name).toBe(
      service.metadata.name,
    );
  });

  it("base64-encodes Secret data by default and redacts to stringData when requested", () => {
    const cfg = createDefaultConfig();
    cfg.secret.data = [
      { id: "s1", key: "TOKEN", value: "super-secret-value-utf8-✓" },
    ];

    const normal = generateManifests(cfg, { redactSecrets: false });
    const secretDoc = parse(
      normal.manifests.find((m) => m.filename === "secret.yaml")!.yaml,
    );
    expect(secretDoc.type).toBe("Opaque");
    expect(
      Buffer.from(secretDoc.data.TOKEN, "base64").toString("utf8"),
    ).toBe("super-secret-value-utf8-✓");
    expect(secretDoc.stringData).toBeUndefined();

    const redacted = generateManifests(cfg, { redactSecrets: true });
    const redactedYaml = redacted.manifests.find(
      (m) => m.filename === "secret.yaml",
    )!.yaml;
    const redactedDoc = parse(redactedYaml);
    expect(redactedYaml).not.toContain("super-secret-value");
    expect(redactedDoc.stringData.TOKEN).toBe(REDACTED_SECRET_PLACEHOLDER);
    expect(redactedDoc.data).toBeUndefined();
  });

  it("omits disabled manifests cleanly", () => {
    const cfg = createDefaultConfig();
    cfg.service.enabled = false;
    cfg.ingress.enabled = false;
    cfg.configMap.enabled = false;
    cfg.secret.enabled = false;

    const result = generateManifests(cfg);
    expect(result.manifests.map((m) => m.filename)).toEqual(["deployment.yaml"]);
  });

  it("wires volume mounts and envFrom when enabled", () => {
    const cfg = createDefaultConfig();
    cfg.configMap.mountAsVolume = true;
    cfg.configMap.mountPath = "/etc/cfg";
    cfg.secret.mountAsVolume = true;
    cfg.secret.mountPath = "/etc/sec";

    const result = generateManifests(cfg);
    const deployment = parse(
      result.manifests.find((m) => m.filename === "deployment.yaml")!.yaml,
    );
    const container = deployment.spec.template.spec.containers[0];

    expect(container.envFrom).toEqual([
      { configMapRef: { name: cfg.configMap.name } },
      { secretRef: { name: cfg.secret.name } },
    ]);
    expect(container.volumeMounts).toHaveLength(2);
    expect(deployment.spec.template.spec.volumes).toHaveLength(2);
  });

  it("emits best-practice warnings for :latest tag and disabled TLS", () => {
    const cfg = createDefaultConfig();
    cfg.deployment.image = "nginx:latest";
    cfg.ingress.tls.enabled = false;
    cfg.deployment.securityContext.runAsNonRoot = false;

    const result = generateManifests(cfg);
    const ids = result.warnings.map((w) => w.id);
    expect(ids).toContain("image-latest-tag");
    expect(ids).toContain("ingress-no-tls");
    expect(ids).toContain("run-as-root");
  });
});
