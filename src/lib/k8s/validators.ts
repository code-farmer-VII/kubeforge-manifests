import { z } from "zod";
import type { KubeForgeConfig } from "@/types/k8s";

const DNS_1123_LABEL_RE = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;
const DNS_1123_SUBDOMAIN_RE =
  /^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;
const IANA_PORT_NAME_RE = /^(?=.*[a-z])[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;
const ENV_VAR_NAME_RE = /^[-._a-zA-Z][-._a-zA-Z0-9]*$/;
const DATA_KEY_RE = /^[-._a-zA-Z0-9]+$/;
const LABEL_KEY_RE =
  /^([a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*\/)?[A-Za-z0-9]([-._A-Za-z0-9]*[A-Za-z0-9])?$/;
const LABEL_VALUE_RE = /^([A-Za-z0-9]([-._A-Za-z0-9]*[A-Za-z0-9])?)?$/;
const CONTAINER_IMAGE_RE =
  /^[a-zA-Z0-9][a-zA-Z0-9._:/-]*(?::[a-zA-Z0-9_][a-zA-Z0-9._-]{0,127})?(?:@sha256:[a-fA-F0-9]{64})?$/;
const CPU_QUANTITY_RE = /^(?:(\d+(?:\.\d+)?)(m)?)$/;
const MEMORY_QUANTITY_RE = /^(\d+(?:\.\d+)?)(Ki|Mi|Gi|Ti|Pi|Ei|k|M|G|T|P|E)?$/;
const STRATEGY_PCT_OR_INT_RE = /^(?:\d+|\d{1,3}%)$/;
const HOSTNAME_RE =
  /^(?:\*\.)?[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;
const REPO_NAME_RE = /^[A-Za-z0-9._-]{1,100}$/;
const ABSOLUTE_PATH_RE = /^\/[A-Za-z0-9._/-]*$/;

const RESERVED_SELECTOR_LABELS = new Set([
  "app.kubernetes.io/name",
  "app.kubernetes.io/instance",
  "app.kubernetes.io/managed-by",
]);

const MEMORY_MULTIPLIERS: Record<string, number> = {
  "": 1,
  k: 1e3,
  M: 1e6,
  G: 1e9,
  T: 1e12,
  P: 1e15,
  E: 1e18,
  Ki: 1024,
  Mi: 1024 ** 2,
  Gi: 1024 ** 3,
  Ti: 1024 ** 4,
  Pi: 1024 ** 5,
  Ei: 1024 ** 6,
};

export function parseCpuMillicores(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  const match = CPU_QUANTITY_RE.exec(value);
  if (!match?.[1]) return null;
  const num = Number.parseFloat(match[1]);
  if (!Number.isFinite(num) || num < 0) return null;
  return match[2] === "m" ? num : num * 1000;
}

export function parseMemoryBytes(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  const match = MEMORY_QUANTITY_RE.exec(value);
  if (!match?.[1]) return null;
  const num = Number.parseFloat(match[1]);
  if (!Number.isFinite(num) || num < 0) return null;
  const unit = match[2] ?? "";
  const mult = MEMORY_MULTIPLIERS[unit];
  if (mult === undefined) return null;
  return num * mult;
}

const dns1123LabelSchema = z
  .string()
  .trim()
  .min(1, "Required")
  .max(63, "Must be 63 characters or fewer")
  .regex(
    DNS_1123_LABEL_RE,
    "Must use lowercase letters, digits, or '-', and start/end with alphanumeric",
  );

const dns1123SubdomainSchema = z
  .string()
  .trim()
  .min(1, "Required")
  .max(253, "Must be 253 characters or fewer")
  .regex(
    DNS_1123_SUBDOMAIN_RE,
    "Must be a valid DNS-1123 subdomain (lowercase alphanumeric, '-', or '.')",
  );

const optionalDns1123SubdomainSchema = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || (v.length <= 253 && DNS_1123_SUBDOMAIN_RE.test(v)),
    "Must be empty or a valid DNS-1123 subdomain",
  );

const portNameSchema = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || (v.length <= 15 && IANA_PORT_NAME_RE.test(v)),
    "Port name must be 1–15 lowercase chars with at least one letter",
  );

const keyValueEntrySchema = z.object({
  id: z.string().min(1).max(120),
  key: z.string().trim().max(253),
  value: z.string().max(32768),
});

const labelEntriesSchema = z.array(keyValueEntrySchema).max(50).superRefine((entries, ctx) => {
  const seen = new Set<string>();
  entries.forEach((entry, index) => {
    if (!entry.key) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: "Label key is required",
      });
      return;
    }
    if (!LABEL_KEY_RE.test(entry.key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: "Invalid Kubernetes label key",
      });
    }
    if (RESERVED_SELECTOR_LABELS.has(entry.key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: "Reserved label managed automatically by KubeForge",
      });
    }
    if (entry.value.length > 63 || !LABEL_VALUE_RE.test(entry.value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "value"],
        message: "Label value must be <= 63 alphanumeric, '-', '_', or '.' chars",
      });
    }
    if (seen.has(entry.key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: `Duplicate label key '${entry.key}'`,
      });
    }
    seen.add(entry.key);
  });
});

const annotationEntriesSchema = z.array(keyValueEntrySchema).max(50).superRefine((entries, ctx) => {
  const seen = new Set<string>();
  entries.forEach((entry, index) => {
    if (!entry.key) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: "Annotation key is required",
      });
      return;
    }
    if (!LABEL_KEY_RE.test(entry.key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: "Invalid Kubernetes annotation key",
      });
    }
    if (seen.has(entry.key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: `Duplicate annotation key '${entry.key}'`,
      });
    }
    seen.add(entry.key);
  });
});

const dataEntriesSchema = z.array(keyValueEntrySchema).max(100).superRefine((entries, ctx) => {
  const seen = new Set<string>();
  entries.forEach((entry, index) => {
    if (!entry.key) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: "Key is required",
      });
      return;
    }
    if (!DATA_KEY_RE.test(entry.key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: "Key may only contain alphanumeric, '-', '_', or '.' characters",
      });
    }
    if (seen.has(entry.key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, "key"],
        message: `Duplicate key '${entry.key}'`,
      });
    }
    seen.add(entry.key);
  });
});

const portNumberSchema = z.number().int().min(1, "Min 1").max(65535, "Max 65535");

const containerPortSchema = z.object({
  id: z.string().min(1).max(120),
  name: portNameSchema,
  containerPort: portNumberSchema,
  protocol: z.enum(["TCP", "UDP", "SCTP"]),
});

const envVarSchema = z.object({
  id: z.string().min(1).max(120),
  name: z
    .string()
    .trim()
    .min(1, "Env var name is required")
    .max(253)
    .regex(ENV_VAR_NAME_RE, "Invalid Kubernetes environment variable name"),
  source: z.enum(["value", "configMapKeyRef", "secretKeyRef"]),
  value: z.string().max(16384),
  refKey: z.string().trim().max(253),
});

const probeSchema = z
  .object({
    type: z.enum(["none", "httpGet", "tcpSocket"]),
    path: z.string().trim().max(512),
    port: portNumberSchema,
    initialDelaySeconds: z.number().int().min(0).max(3600),
    periodSeconds: z.number().int().min(1).max(3600),
    timeoutSeconds: z.number().int().min(1).max(300),
    failureThreshold: z.number().int().min(1).max(30),
  })
  .superRefine((probe, ctx) => {
    if (probe.type === "httpGet" && !probe.path.startsWith("/")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["path"],
        message: "HTTP probe path must start with '/'",
      });
    }
  });

const cpuQuantitySchema = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || parseCpuMillicores(v) !== null,
    "Invalid CPU quantity (e.g. 100m, 0.5, 2)",
  );

const memoryQuantitySchema = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || parseMemoryBytes(v) !== null,
    "Invalid memory quantity (e.g. 128Mi, 1Gi, 512M)",
  );

const resourcesSchema = z
  .object({
    cpuRequest: cpuQuantitySchema,
    memoryRequest: memoryQuantitySchema,
    cpuLimit: cpuQuantitySchema,
    memoryLimit: memoryQuantitySchema,
  })
  .superRefine((res, ctx) => {
    const cpuReq = parseCpuMillicores(res.cpuRequest);
    const cpuLim = parseCpuMillicores(res.cpuLimit);
    if (cpuReq !== null && cpuLim !== null && cpuReq > cpuLim) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cpuRequest"],
        message: "CPU request cannot exceed CPU limit",
      });
    }

    const memReq = parseMemoryBytes(res.memoryRequest);
    const memLim = parseMemoryBytes(res.memoryLimit);
    if (memReq !== null && memLim !== null && memReq > memLim) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["memoryRequest"],
        message: "Memory request cannot exceed memory limit",
      });
    }
  });

const securityContextSchema = z.object({
  runAsNonRoot: z.boolean(),
  readOnlyRootFilesystem: z.boolean(),
  allowPrivilegeEscalation: z.boolean(),
  runAsUser: z.number().int().min(0).max(2147483647).nullable(),
});

const deploymentSchema = z
  .object({
    name: dns1123SubdomainSchema,
    namespace: dns1123LabelSchema,
    containerName: dns1123LabelSchema,
    image: z
      .string()
      .trim()
      .min(1, "Container image is required")
      .max(512, "Image reference is too long")
      .regex(
        CONTAINER_IMAGE_RE,
        "Enter a valid image reference (e.g. nginx:1.27 or ghcr.io/org/app:1.0.0)",
      ),
    imagePullPolicy: z.enum(["IfNotPresent", "Always", "Never"]),
    replicas: z.number().int().min(0, "Min 0").max(1000, "Max 1000"),
    strategyType: z.enum(["RollingUpdate", "Recreate"]),
    maxSurge: z
      .string()
      .trim()
      .regex(STRATEGY_PCT_OR_INT_RE, "Use an integer or percentage (e.g. 1 or 25%)"),
    maxUnavailable: z
      .string()
      .trim()
      .regex(STRATEGY_PCT_OR_INT_RE, "Use an integer or percentage (e.g. 0 or 25%)"),
    serviceAccountName: optionalDns1123SubdomainSchema,
    imagePullSecrets: z.array(dns1123SubdomainSchema).max(20),
    labels: labelEntriesSchema,
    annotations: annotationEntriesSchema,
    ports: z.array(containerPortSchema).max(30),
    envVars: z.array(envVarSchema).max(100),
    resources: resourcesSchema,
    livenessProbe: probeSchema,
    readinessProbe: probeSchema,
    securityContext: securityContextSchema,
    command: z.array(z.string().max(1024)).max(50),
    args: z.array(z.string().max(1024)).max(100),
  })
  .superRefine((dep, ctx) => {
    const portNames = new Set<string>();
    dep.ports.forEach((p, idx) => {
      if (p.name) {
        if (portNames.has(p.name)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["ports", idx, "name"],
            message: `Duplicate container port name '${p.name}'`,
          });
        }
        portNames.add(p.name);
      }
    });

    const envNames = new Set<string>();
    dep.envVars.forEach((env, idx) => {
      if (envNames.has(env.name)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["envVars", idx, "name"],
          message: `Duplicate environment variable '${env.name}'`,
        });
      }
      envNames.add(env.name);
    });

    if (dep.securityContext.runAsNonRoot && dep.securityContext.runAsUser === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["securityContext", "runAsUser"],
        message: "runAsUser cannot be 0 when runAsNonRoot is enabled",
      });
    }
  });

const servicePortSchema = z.object({
  id: z.string().min(1).max(120),
  name: portNameSchema,
  port: portNumberSchema,
  targetPort: portNumberSchema,
  nodePort: z.number().int().min(30000, "Min 30000").max(32767, "Max 32767").nullable(),
  protocol: z.enum(["TCP", "UDP", "SCTP"]),
});

const serviceSchema = z
  .object({
    enabled: z.boolean(),
    name: dns1123SubdomainSchema,
    type: z.enum(["ClusterIP", "NodePort", "LoadBalancer"]),
    ports: z.array(servicePortSchema).max(30),
    annotations: annotationEntriesSchema,
  })
  .superRefine((svc, ctx) => {
    if (!svc.enabled) return;
    if (svc.ports.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ports"],
        message: "At least one Service port is required when Service is enabled",
      });
    }
    const seenNames = new Set<string>();
    svc.ports.forEach((p, idx) => {
      if (svc.ports.length > 1 && !p.name) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ports", idx, "name"],
          message: "Port name is required when a Service exposes multiple ports",
        });
      }
      if (p.name) {
        if (seenNames.has(p.name)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["ports", idx, "name"],
            message: `Duplicate Service port name '${p.name}'`,
          });
        }
        seenNames.add(p.name);
      }
    });
  });

const configMapSchema = z
  .object({
    enabled: z.boolean(),
    name: dns1123SubdomainSchema,
    data: dataEntriesSchema,
    mountAsEnvFrom: z.boolean(),
    mountAsVolume: z.boolean(),
    mountPath: z.string().trim().max(512),
  })
  .superRefine((cm, ctx) => {
    if (!cm.enabled) return;
    if (cm.mountAsVolume && (!cm.mountPath || !ABSOLUTE_PATH_RE.test(cm.mountPath))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mountPath"],
        message: "Volume mount path must be an absolute path (e.g. /etc/config)",
      });
    }
  });

const secretSchema = z
  .object({
    enabled: z.boolean(),
    name: dns1123SubdomainSchema,
    data: dataEntriesSchema,
    mountAsEnvFrom: z.boolean(),
    mountAsVolume: z.boolean(),
    mountPath: z.string().trim().max(512),
  })
  .superRefine((sec, ctx) => {
    if (!sec.enabled) return;
    if (sec.mountAsVolume && (!sec.mountPath || !ABSOLUTE_PATH_RE.test(sec.mountPath))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mountPath"],
        message: "Volume mount path must be an absolute path (e.g. /etc/secrets)",
      });
    }
  });

const ingressPathSchema = z.object({
  id: z.string().min(1).max(120),
  path: z
    .string()
    .trim()
    .min(1, "Path is required")
    .max(512)
    .refine((v) => v.startsWith("/"), "Ingress path must start with '/'"),
  pathType: z.enum(["Prefix", "Exact", "ImplementationSpecific"]),
  servicePort: portNumberSchema,
});

const ingressRuleSchema = z.object({
  id: z.string().min(1).max(120),
  host: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (v.length <= 253 && HOSTNAME_RE.test(v)),
      "Enter a valid hostname (e.g. api.example.com)",
    ),
  paths: z.array(ingressPathSchema).min(1, "Add at least one path").max(30),
});

const ingressSchema = z
  .object({
    enabled: z.boolean(),
    name: dns1123SubdomainSchema,
    ingressClassName: optionalDns1123SubdomainSchema,
    annotations: annotationEntriesSchema,
    tls: z.object({
      enabled: z.boolean(),
      secretName: z.string().trim().max(253),
      hosts: z.array(z.string().trim().max(253)).max(30),
    }),
    rules: z.array(ingressRuleSchema).max(20),
  })
  .superRefine((ing, ctx) => {
    if (!ing.enabled) return;
    if (ing.rules.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rules"],
        message: "At least one Ingress rule is required when Ingress is enabled",
      });
    }
    if (ing.tls.enabled) {
      if (!ing.tls.secretName || !DNS_1123_SUBDOMAIN_RE.test(ing.tls.secretName)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["tls", "secretName"],
          message: "TLS secret name must be a valid DNS-1123 subdomain",
        });
      }
      const validHosts = ing.tls.hosts.filter((h) => h.length > 0);
      if (validHosts.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["tls", "hosts"],
          message: "Provide at least one TLS host",
        });
      } else {
        validHosts.forEach((h, idx) => {
          if (!HOSTNAME_RE.test(h)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ["tls", "hosts", idx],
              message: `Invalid TLS host '${h}'`,
            });
          }
        });
      }
    }
  });

export const kubeForgeConfigSchema: z.ZodType<KubeForgeConfig> = z
  .object({
    deployment: deploymentSchema,
    service: serviceSchema,
    configMap: configMapSchema,
    secret: secretSchema,
    ingress: ingressSchema,
  })
  .superRefine((cfg, ctx) => {
    // Env var keyRef cross-checks
    cfg.deployment.envVars.forEach((env, idx) => {
      if (env.source === "configMapKeyRef") {
        if (!cfg.configMap.enabled) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["deployment", "envVars", idx, "source"],
            message: "Enable ConfigMap to reference ConfigMap keys",
          });
        } else if (!env.refKey) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["deployment", "envVars", idx, "refKey"],
            message: "Select a ConfigMap key",
          });
        } else if (!cfg.configMap.data.some((d) => d.key === env.refKey)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["deployment", "envVars", idx, "refKey"],
            message: `Key '${env.refKey}' does not exist in ConfigMap`,
          });
        }
      }

      if (env.source === "secretKeyRef") {
        if (!cfg.secret.enabled) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["deployment", "envVars", idx, "source"],
            message: "Enable Secret to reference Secret keys",
          });
        } else if (!env.refKey) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["deployment", "envVars", idx, "refKey"],
            message: "Select a Secret key",
          });
        } else if (!cfg.secret.data.some((d) => d.key === env.refKey)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["deployment", "envVars", idx, "refKey"],
            message: `Key '${env.refKey}' does not exist in Secret`,
          });
        }
      }
    });

    // Prevent colliding volume mount paths
    if (
      cfg.configMap.enabled &&
      cfg.configMap.mountAsVolume &&
      cfg.secret.enabled &&
      cfg.secret.mountAsVolume &&
      cfg.configMap.mountPath.replace(/\/+$/, "") ===
        cfg.secret.mountPath.replace(/\/+$/, "")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["secret", "mountPath"],
        message: "Secret mount path must differ from ConfigMap mount path",
      });
    }

    // Ingress requires Service enabled and valid backend port
    if (cfg.ingress.enabled) {
      if (!cfg.service.enabled) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ingress", "enabled"],
          message: "Enable Service so Ingress has a valid backend target",
        });
      } else {
        const svcPorts = new Set(cfg.service.ports.map((p) => p.port));
        cfg.ingress.rules.forEach((rule, rIdx) => {
          rule.paths.forEach((p, pIdx) => {
            if (!svcPorts.has(p.servicePort)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["ingress", "rules", rIdx, "paths", pIdx, "servicePort"],
                message: `Port ${p.servicePort} is not exposed by the Service`,
              });
            }
          });
        });
      }
    }
  });

export const manifestGenerateRequestSchema = z.object({
  config: kubeForgeConfigSchema,
  secretMode: z.enum(["include", "redact"]).optional().default("include"),
});

export const dynamicOAuthRequestSchema = z.object({
  clientId: z
    .string()
    .trim()
    .min(1, "GitHub Client ID is required")
    .max(200, "GitHub Client ID is too long")
    .regex(/^\S+$/, "GitHub Client ID must not contain spaces"),
  clientSecret: z
    .string()
    .trim()
    .min(1, "GitHub Client Secret is required")
    .max(255, "GitHub Client Secret is too long")
    .regex(/^\S+$/, "GitHub Client Secret must not contain spaces"),
  redirectUri: z
    .string()
    .trim()
    .url("Redirect URI must be a valid URL")
    .refine((value) => {
      try {
        const parsed = new URL(value);
        return (
          (parsed.protocol === "http:" || parsed.protocol === "https:") &&
          parsed.pathname === "/api/auth/github/callback"
        );
      } catch {
        return false;
      }
    }, "Redirect URI must use http/https and end with /api/auth/github/callback"),
});

export const gitHubPushRequestSchema = z.object({
  repositoryName: z
    .string()
    .trim()
    .min(1, "Repository name is required")
    .max(100, "Repository name must be 100 characters or fewer")
    .regex(
      REPO_NAME_RE,
      "Repository name may only contain letters, numbers, '.', '_', and '-'",
    )
    .refine(
      (name) => name !== "." && name !== ".." && !name.endsWith(".git"),
      "Invalid repository name",
    ),
  description: z.string().trim().max(250, "Description must be 250 characters or fewer").default(""),
  isPrivate: z.boolean().default(true),
  commitMessage: z
    .string()
    .trim()
    .min(1, "Commit message is required")
    .max(200, "Commit message must be 200 characters or fewer")
    .default("feat: add Kubernetes manifests generated by KubeForge"),
  secretMode: z.enum(["include", "redact"]).default("redact"),
  githubToken: z
    .string()
    .trim()
    .min(10, "Enter a valid GitHub Personal Access Token")
    .max(255, "GitHub token is too long")
    .regex(/^\S+$/, "GitHub token must not contain spaces")
    .optional(),
  config: kubeForgeConfigSchema,
});

export function formatZodIssues(error: z.ZodError): Record<string, string> {
  const map: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !(key in map)) {
      map[key] = issue.message;
    } else if (!key && !("_root" in map)) {
      map._root = issue.message;
    }
  }
  return map;
}
