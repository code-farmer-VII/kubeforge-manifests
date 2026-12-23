import type { KubeForgeConfig, ProbeConfig } from "@/types/k8s";
import {
  buildMetadata,
  buildSelectorLabels,
  buildStandardLabels,
} from "./metadata";

function buildProbe(probe: ProbeConfig): Record<string, unknown> | undefined {
  if (probe.type === "none") return undefined;

  const base: Record<string, unknown> = {
    initialDelaySeconds: probe.initialDelaySeconds,
    periodSeconds: probe.periodSeconds,
    timeoutSeconds: probe.timeoutSeconds,
    failureThreshold: probe.failureThreshold,
  };

  if (probe.type === "httpGet") {
    return {
      httpGet: {
        path: probe.path || "/",
        port: probe.port,
      },
      ...base,
    };
  }

  return {
    tcpSocket: {
      port: probe.port,
    },
    ...base,
  };
}

export function buildDeploymentManifest(config: KubeForgeConfig): Record<string, unknown> {
  const { deployment, configMap, secret } = config;
  const selectorLabels = buildSelectorLabels(deployment);
  const labels = buildStandardLabels(deployment, deployment.labels);

  const strategy =
    deployment.strategyType === "RollingUpdate"
      ? {
          type: "RollingUpdate",
          rollingUpdate: {
            maxSurge: /^\d+$/.test(deployment.maxSurge)
              ? Number.parseInt(deployment.maxSurge, 10)
              : deployment.maxSurge,
            maxUnavailable: /^\d+$/.test(deployment.maxUnavailable)
              ? Number.parseInt(deployment.maxUnavailable, 10)
              : deployment.maxUnavailable,
          },
        }
      : { type: "Recreate" };

  const container: Record<string, unknown> = {
    name: deployment.containerName,
    image: deployment.image,
    imagePullPolicy: deployment.imagePullPolicy,
  };

  if (deployment.command.length > 0) {
    container.command = deployment.command;
  }

  if (deployment.args.length > 0) {
    container.args = deployment.args;
  }

  if (deployment.ports.length > 0) {
    container.ports = deployment.ports.map((p) => {
      const portObj: Record<string, unknown> = {};
      if (p.name) portObj.name = p.name;
      portObj.containerPort = p.containerPort;
      portObj.protocol = p.protocol;
      return portObj;
    });
  }

  // envFrom referencing enabled ConfigMap / Secret
  const envFrom: Record<string, unknown>[] = [];
  if (configMap.enabled && configMap.mountAsEnvFrom) {
    envFrom.push({ configMapRef: { name: configMap.name } });
  }
  if (secret.enabled && secret.mountAsEnvFrom) {
    envFrom.push({ secretRef: { name: secret.name } });
  }
  if (envFrom.length > 0) {
    container.envFrom = envFrom;
  }

  // Explicit env vars
  if (deployment.envVars.length > 0) {
    container.env = deployment.envVars.map((env) => {
      if (env.source === "configMapKeyRef") {
        return {
          name: env.name,
          valueFrom: {
            configMapKeyRef: {
              name: configMap.name,
              key: env.refKey,
            },
          },
        };
      }
      if (env.source === "secretKeyRef") {
        return {
          name: env.name,
          valueFrom: {
            secretKeyRef: {
              name: secret.name,
              key: env.refKey,
            },
          },
        };
      }
      return {
        name: env.name,
        value: env.value,
      };
    });
  }

  // Resources
  const requests: Record<string, string> = {};
  const limits: Record<string, string> = {};
  if (deployment.resources.cpuRequest.trim()) {
    requests.cpu = deployment.resources.cpuRequest.trim();
  }
  if (deployment.resources.memoryRequest.trim()) {
    requests.memory = deployment.resources.memoryRequest.trim();
  }
  if (deployment.resources.cpuLimit.trim()) {
    limits.cpu = deployment.resources.cpuLimit.trim();
  }
  if (deployment.resources.memoryLimit.trim()) {
    limits.memory = deployment.resources.memoryLimit.trim();
  }
  if (Object.keys(requests).length > 0 || Object.keys(limits).length > 0) {
    const resources: Record<string, Record<string, string>> = {};
    if (Object.keys(requests).length > 0) resources.requests = requests;
    if (Object.keys(limits).length > 0) resources.limits = limits;
    container.resources = resources;
  }

  // Probes
  const livenessProbe = buildProbe(deployment.livenessProbe);
  if (livenessProbe) container.livenessProbe = livenessProbe;

  const readinessProbe = buildProbe(deployment.readinessProbe);
  if (readinessProbe) container.readinessProbe = readinessProbe;

  // Container securityContext
  container.securityContext = {
    allowPrivilegeEscalation: deployment.securityContext.allowPrivilegeEscalation,
    readOnlyRootFilesystem: deployment.securityContext.readOnlyRootFilesystem,
  };

  // Volume mounts and volumes for ConfigMap / Secret
  const volumeMounts: Record<string, unknown>[] = [];
  const volumes: Record<string, unknown>[] = [];

  if (configMap.enabled && configMap.mountAsVolume) {
    const volName = "configmap-volume";
    volumeMounts.push({
      name: volName,
      mountPath: configMap.mountPath,
      readOnly: true,
    });
    volumes.push({
      name: volName,
      configMap: { name: configMap.name },
    });
  }

  if (secret.enabled && secret.mountAsVolume) {
    const volName = "secret-volume";
    volumeMounts.push({
      name: volName,
      mountPath: secret.mountPath,
      readOnly: true,
    });
    volumes.push({
      name: volName,
      secret: { secretName: secret.name },
    });
  }

  if (volumeMounts.length > 0) {
    container.volumeMounts = volumeMounts;
  }

  const podSecurityContext: Record<string, unknown> = {
    runAsNonRoot: deployment.securityContext.runAsNonRoot,
  };
  if (deployment.securityContext.runAsUser !== null) {
    podSecurityContext.runAsUser = deployment.securityContext.runAsUser;
  }

  const podSpec: Record<string, unknown> = {
    securityContext: podSecurityContext,
    containers: [container],
  };

  if (deployment.serviceAccountName.trim()) {
    podSpec.serviceAccountName = deployment.serviceAccountName.trim();
  }

  if (deployment.imagePullSecrets.length > 0) {
    podSpec.imagePullSecrets = deployment.imagePullSecrets
      .filter((name) => name.trim().length > 0)
      .map((name) => ({ name: name.trim() }));
  }

  if (volumes.length > 0) {
    podSpec.volumes = volumes;
  }

  const podTemplateMetadata: Record<string, unknown> = {
    labels,
  };

  return {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: buildMetadata({
      name: deployment.name,
      namespace: deployment.namespace,
      labels,
      annotations: deployment.annotations,
    }),
    spec: {
      replicas: deployment.replicas,
      strategy,
      selector: {
        matchLabels: selectorLabels,
      },
      template: {
        metadata: podTemplateMetadata,
        spec: podSpec,
      },
    },
  };
}
