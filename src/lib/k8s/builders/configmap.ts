import type { KubeForgeConfig } from "@/types/k8s";
import { buildMetadata, buildStandardLabels, entriesToRecord } from "./metadata";

export function buildConfigMapManifest(config: KubeForgeConfig): Record<string, unknown> {
  const { deployment, configMap } = config;
  const labels = buildStandardLabels(deployment);

  return {
    apiVersion: "v1",
    kind: "ConfigMap",
    metadata: buildMetadata({
      name: configMap.name,
      namespace: deployment.namespace,
      labels,
    }),
    data: entriesToRecord(configMap.data),
  };
}
