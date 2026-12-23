import type { KubeForgeConfig } from "@/types/k8s";

export function createDefaultConfig(): KubeForgeConfig {
  return {
    deployment: {
      name: "web-api",
      namespace: "production",
      containerName: "web-api",
      image: "ghcr.io/example/web-api:1.0.0",
      imagePullPolicy: "IfNotPresent",
      replicas: 2,
      strategyType: "RollingUpdate",
      maxSurge: "25%",
      maxUnavailable: "0",
      serviceAccountName: "",
      imagePullSecrets: [],
      labels: [],
      annotations: [],
      ports: [
        {
          id: "port-http",
          name: "http",
          containerPort: 8080,
          protocol: "TCP",
        },
      ],
      envVars: [
        {
          id: "env-node-env",
          name: "NODE_ENV",
          source: "value",
          value: "production",
          refKey: "",
        },
      ],
      resources: {
        cpuRequest: "100m",
        memoryRequest: "128Mi",
        cpuLimit: "500m",
        memoryLimit: "512Mi",
      },
      livenessProbe: {
        type: "httpGet",
        path: "/healthz",
        port: 8080,
        initialDelaySeconds: 15,
        periodSeconds: 20,
        timeoutSeconds: 3,
        failureThreshold: 3,
      },
      readinessProbe: {
        type: "httpGet",
        path: "/readyz",
        port: 8080,
        initialDelaySeconds: 5,
        periodSeconds: 10,
        timeoutSeconds: 3,
        failureThreshold: 3,
      },
      securityContext: {
        runAsNonRoot: true,
        readOnlyRootFilesystem: true,
        allowPrivilegeEscalation: false,
        runAsUser: 10001,
      },
      command: [],
      args: [],
    },
    service: {
      enabled: true,
      name: "web-api",
      type: "ClusterIP",
      ports: [
        {
          id: "svc-port-http",
          name: "http",
          port: 80,
          targetPort: 8080,
          nodePort: null,
          protocol: "TCP",
        },
      ],
      annotations: [],
    },
    configMap: {
      enabled: true,
      name: "web-api-config",
      data: [
        { id: "cm-log-level", key: "LOG_LEVEL", value: "info" },
        { id: "cm-port", key: "PORT", value: "8080" },
      ],
      mountAsEnvFrom: true,
      mountAsVolume: false,
      mountPath: "/etc/config",
    },
    secret: {
      enabled: true,
      name: "web-api-secret",
      data: [
        { id: "sec-api-key", key: "API_KEY", value: "REPLACE_WITH_YOUR_SECRET" },
      ],
      mountAsEnvFrom: true,
      mountAsVolume: false,
      mountPath: "/etc/secrets",
    },
    ingress: {
      enabled: true,
      name: "web-api-ingress",
      ingressClassName: "nginx",
      annotations: [
        {
          id: "ing-ann-issuer",
          key: "cert-manager.io/cluster-issuer",
          value: "letsencrypt-prod",
        },
      ],
      tls: {
        enabled: true,
        secretName: "web-api-tls",
        hosts: ["api.example.com"],
      },
      rules: [
        {
          id: "ing-rule-1",
          host: "api.example.com",
          paths: [
            {
              id: "ing-path-1",
              path: "/",
              pathType: "Prefix",
              servicePort: 80,
            },
          ],
        },
      ],
    },
  };
}
