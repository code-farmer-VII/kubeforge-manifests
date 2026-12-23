import type { KubeForgeConfig } from "@/types/k8s";
import { buildMetadata, buildStandardLabels } from "./metadata";

export function buildIngressManifest(config: KubeForgeConfig): Record<string, unknown> {
  const { deployment, service, ingress } = config;
  const labels = buildStandardLabels(deployment);

  const spec: Record<string, unknown> = {};

  if (ingress.ingressClassName.trim()) {
    spec.ingressClassName = ingress.ingressClassName.trim();
  }

  if (ingress.tls.enabled) {
    spec.tls = [
      {
        hosts: ingress.tls.hosts.filter((h) => h.trim().length > 0),
        secretName: ingress.tls.secretName.trim(),
      },
    ];
  }

  spec.rules = ingress.rules.map((rule) => {
    const ruleObj: Record<string, unknown> = {};
    if (rule.host.trim()) {
      ruleObj.host = rule.host.trim();
    }
    ruleObj.http = {
      paths: rule.paths.map((p) => ({
        path: p.path,
        pathType: p.pathType,
        backend: {
          service: {
            name: service.name,
            port: {
              number: p.servicePort,
            },
          },
        },
      })),
    };
    return ruleObj;
  });

  return {
    apiVersion: "networking.k8s.io/v1",
    kind: "Ingress",
    metadata: buildMetadata({
      name: ingress.name,
      namespace: deployment.namespace,
      labels,
      annotations: ingress.annotations,
    }),
    spec,
  };
}
