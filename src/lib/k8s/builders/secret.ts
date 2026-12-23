import type { KubeForgeConfig } from "@/types/k8s";
import { buildMetadata, buildStandardLabels, entriesToRecord } from "./metadata";

export const REDACTED_SECRET_PLACEHOLDER = "<REPLACE_WITH_SECRET>";

/**
 * Cross-runtime UTF-8 safe base64 encoder (works identically in Browser & Node.js).
 */
export function encodeUtf8Base64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function buildSecretManifest(
  config: KubeForgeConfig,
  options: { redactSecrets?: boolean } = {},
): Record<string, unknown> {
  const { deployment, secret } = config;
  const labels = buildStandardLabels(deployment);
  const rawEntries = entriesToRecord(secret.data);

  if (options.redactSecrets) {
    const stringData: Record<string, string> = {};
    for (const key of Object.keys(rawEntries)) {
      stringData[key] = REDACTED_SECRET_PLACEHOLDER;
    }
    return {
      apiVersion: "v1",
      kind: "Secret",
      metadata: buildMetadata({
        name: secret.name,
        namespace: deployment.namespace,
        labels,
      }),
      type: "Opaque",
      stringData,
    };
  }

  const data: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawEntries)) {
    data[key] = encodeUtf8Base64(value);
  }

  return {
    apiVersion: "v1",
    kind: "Secret",
    metadata: buildMetadata({
      name: secret.name,
      namespace: deployment.namespace,
      labels,
    }),
    type: "Opaque",
    data,
  };
}
