import type { DeploymentConfig, KeyValueEntry } from "@/types/k8s";

export function entriesToRecord(entries: KeyValueEntry[]): Record<string, string> {
  const record: Record<string, string> = {};
  for (const entry of entries) {
    const key = entry.key.trim();
    if (key) {
      record[key] = entry.value;
    }
  }
  return record;
}

export function buildSelectorLabels(deployment: DeploymentConfig): Record<string, string> {
  return {
    "app.kubernetes.io/name": deployment.name,
    "app.kubernetes.io/instance": deployment.name,
  };
}

export function buildStandardLabels(
  deployment: DeploymentConfig,
  extraLabels: KeyValueEntry[] = [],
): Record<string, string> {
  return {
    ...entriesToRecord(extraLabels),
    ...buildSelectorLabels(deployment),
    "app.kubernetes.io/managed-by": "kubeforge",
  };
}

export function buildMetadata(params: {
  name: string;
  namespace: string;
  labels: Record<string, string>;
  annotations?: KeyValueEntry[];
}): Record<string, unknown> {
  const metadata: Record<string, unknown> = {
    name: params.name,
    namespace: params.namespace,
    labels: params.labels,
  };

  if (params.annotations && params.annotations.length > 0) {
    const annotationsRecord = entriesToRecord(params.annotations);
    if (Object.keys(annotationsRecord).length > 0) {
      metadata.annotations = annotationsRecord;
    }
  }

  return metadata;
}
