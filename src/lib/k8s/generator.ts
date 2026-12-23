import { stringify } from "yaml";
import type {
  GeneratedManifest,
  GenerateManifestsResult,
  KubeForgeConfig,
  ManifestWarning,
} from "@/types/k8s";
import { buildConfigMapManifest } from "./builders/configmap";
import { buildDeploymentManifest } from "./builders/deployment";
import { buildIngressManifest } from "./builders/ingress";
import { buildSecretManifest } from "./builders/secret";
import { buildServiceManifest } from "./builders/service";

export interface GenerateOptions {
  redactSecrets?: boolean;
}

function toYaml(doc: Record<string, unknown>, headerComment?: string): string {
  const body = stringify(doc, {
    indent: 2,
    lineWidth: 120,
    minContentWidth: 0,
  });
  return headerComment ? `${headerComment}\n${body}` : body;
}

export function collectWarnings(
  config: KubeForgeConfig,
  options: GenerateOptions = {},
): ManifestWarning[] {
  const warnings: ManifestWarning[] = [];
  const { deployment, secret, ingress } = config;

  // Image tag check
  const imageRef = deployment.image.trim();
  const hasDigest = imageRef.includes("@sha256:");
  const lastSegment = imageRef.split("/").pop() ?? "";
  const hasExplicitTag = lastSegment.includes(":");
  if (!hasDigest && (!hasExplicitTag || lastSegment.endsWith(":latest"))) {
    warnings.push({
      id: "image-latest-tag",
      severity: "warning",
      section: "deployment",
      message:
        "Container image uses ':latest' or omits a tag. Pin an immutable version tag or digest for reproducible rollouts.",
    });
  }

  // Replicas
  if (deployment.replicas === 1) {
    warnings.push({
      id: "single-replica",
      severity: "info",
      section: "deployment",
      message:
        "Single replica configured. Consider 2+ replicas for high availability during rollouts and node maintenance.",
    });
  }

  // Resource limits
  if (!deployment.resources.cpuLimit.trim() || !deployment.resources.memoryLimit.trim()) {
    warnings.push({
      id: "missing-limits",
      severity: "warning",
      section: "deployment",
      message:
        "CPU or memory limit is not set. Defining limits prevents noisy-neighbor resource exhaustion.",
    });
  }

  // Probes
  if (deployment.readinessProbe.type === "none") {
    warnings.push({
      id: "missing-readiness",
      severity: "info",
      section: "deployment",
      message:
        "Readiness probe is disabled. Add one so traffic only routes to healthy pods.",
    });
  }

  // Security context
  if (!deployment.securityContext.runAsNonRoot) {
    warnings.push({
      id: "run-as-root",
      severity: "warning",
      section: "deployment",
      message:
        "runAsNonRoot is disabled. Enable it to reduce container privilege exposure.",
    });
  }

  // Secret handling
  if (secret.enabled && secret.data.length > 0 && !options.redactSecrets) {
    warnings.push({
      id: "secret-base64",
      severity: "warning",
      section: "secret",
      message:
        "Kubernetes Secret data uses Base64 encoding, not encryption. Avoid committing live values to public repositories.",
    });
  }

  // Ingress TLS
  if (ingress.enabled && !ingress.tls.enabled) {
    warnings.push({
      id: "ingress-no-tls",
      severity: "warning",
      section: "ingress",
      message:
        "Ingress TLS is disabled. Enable TLS for encrypted HTTPS traffic in production.",
    });
  }

  return warnings;
}

export function generateManifests(
  config: KubeForgeConfig,
  options: GenerateOptions = {},
): GenerateManifestsResult {
  const manifests: GeneratedManifest[] = [];
  const ns = config.deployment.namespace;

  if (config.configMap.enabled) {
    manifests.push({
      filename: "configmap.yaml",
      kind: "ConfigMap",
      name: config.configMap.name,
      namespace: ns,
      yaml: toYaml(buildConfigMapManifest(config)),
    });
  }

  if (config.secret.enabled) {
    const comment = options.redactSecrets
      ? "# Secret values redacted by KubeForge before Git commit. Replace placeholders before applying."
      : undefined;
    manifests.push({
      filename: "secret.yaml",
      kind: "Secret",
      name: config.secret.name,
      namespace: ns,
      yaml: toYaml(buildSecretManifest(config, options), comment),
    });
  }

  manifests.push({
    filename: "deployment.yaml",
    kind: "Deployment",
    name: config.deployment.name,
    namespace: ns,
    yaml: toYaml(buildDeploymentManifest(config)),
  });

  if (config.service.enabled) {
    manifests.push({
      filename: "service.yaml",
      kind: "Service",
      name: config.service.name,
      namespace: ns,
      yaml: toYaml(buildServiceManifest(config)),
    });
  }

  if (config.ingress.enabled) {
    manifests.push({
      filename: "ingress.yaml",
      kind: "Ingress",
      name: config.ingress.name,
      namespace: ns,
      yaml: toYaml(buildIngressManifest(config)),
    });
  }

  const combinedYaml = manifests.map((m) => m.yaml.trimEnd()).join("\n---\n") + "\n";

  return {
    manifests,
    combinedYaml,
    warnings: collectWarnings(config, options),
  };
}
