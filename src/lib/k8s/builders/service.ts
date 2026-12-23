import type { KubeForgeConfig } from "@/types/k8s";
import {
  buildMetadata,
  buildSelectorLabels,
  buildStandardLabels,
} from "./metadata";

export function buildServiceManifest(config: KubeForgeConfig): Record<string, unknown> {
  const { deployment, service } = config;
  const labels = buildStandardLabels(deployment);
  const selector = buildSelectorLabels(deployment);

  const ports = service.ports.map((p) => {
    const portObj: Record<string, unknown> = {};
    if (p.name) portObj.name = p.name;
    portObj.protocol = p.protocol;
    portObj.port = p.port;
    portObj.targetPort = p.targetPort;
    if (service.type === "NodePort" && p.nodePort !== null) {
      portObj.nodePort = p.nodePort;
    }
    return portObj;
  });

  return {
    apiVersion: "v1",
    kind: "Service",
    metadata: buildMetadata({
      name: service.name,
      namespace: deployment.namespace,
      labels,
      annotations: service.annotations,
    }),
    spec: {
      type: service.type,
      selector,
      ports,
    },
  };
}
