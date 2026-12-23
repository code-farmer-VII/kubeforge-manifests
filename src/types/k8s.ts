export type PortProtocol = "TCP" | "UDP" | "SCTP";
export type ImagePullPolicy = "IfNotPresent" | "Always" | "Never";
export type DeploymentStrategyType = "RollingUpdate" | "Recreate";
export type ServiceType = "ClusterIP" | "NodePort" | "LoadBalancer";
export type IngressPathType = "Prefix" | "Exact" | "ImplementationSpecific";
export type ProbeType = "none" | "httpGet" | "tcpSocket";
export type EnvVarSourceType = "value" | "configMapKeyRef" | "secretKeyRef";
export type SecretMode = "include" | "redact";

export type ManifestKind =
  | "Deployment"
  | "Service"
  | "ConfigMap"
  | "Secret"
  | "Ingress";

export type ManifestFilename =
  | "deployment.yaml"
  | "service.yaml"
  | "configmap.yaml"
  | "secret.yaml"
  | "ingress.yaml";

export interface KeyValueEntry {
  id: string;
  key: string;
  value: string;
}

export interface ContainerPortConfig {
  id: string;
  name: string;
  containerPort: number;
  protocol: PortProtocol;
}

export interface EnvVarConfig {
  id: string;
  name: string;
  source: EnvVarSourceType;
  value: string;
  refKey: string;
}

export interface ProbeConfig {
  type: ProbeType;
  path: string;
  port: number;
  initialDelaySeconds: number;
  periodSeconds: number;
  timeoutSeconds: number;
  failureThreshold: number;
}

export interface ResourceRequirementsConfig {
  cpuRequest: string;
  memoryRequest: string;
  cpuLimit: string;
  memoryLimit: string;
}

export interface SecurityContextConfig {
  runAsNonRoot: boolean;
  readOnlyRootFilesystem: boolean;
  allowPrivilegeEscalation: boolean;
  runAsUser: number | null;
}

export interface DeploymentConfig {
  name: string;
  namespace: string;
  containerName: string;
  image: string;
  imagePullPolicy: ImagePullPolicy;
  replicas: number;
  strategyType: DeploymentStrategyType;
  maxSurge: string;
  maxUnavailable: string;
  serviceAccountName: string;
  imagePullSecrets: string[];
  labels: KeyValueEntry[];
  annotations: KeyValueEntry[];
  ports: ContainerPortConfig[];
  envVars: EnvVarConfig[];
  resources: ResourceRequirementsConfig;
  livenessProbe: ProbeConfig;
  readinessProbe: ProbeConfig;
  securityContext: SecurityContextConfig;
  command: string[];
  args: string[];
}

export interface ServicePortConfig {
  id: string;
  name: string;
  port: number;
  targetPort: number;
  nodePort: number | null;
  protocol: PortProtocol;
}

export interface ServiceConfig {
  enabled: boolean;
  name: string;
  type: ServiceType;
  ports: ServicePortConfig[];
  annotations: KeyValueEntry[];
}

export interface ConfigMapConfig {
  enabled: boolean;
  name: string;
  data: KeyValueEntry[];
  mountAsEnvFrom: boolean;
  mountAsVolume: boolean;
  mountPath: string;
}

export interface SecretConfig {
  enabled: boolean;
  name: string;
  data: KeyValueEntry[];
  mountAsEnvFrom: boolean;
  mountAsVolume: boolean;
  mountPath: string;
}

export interface IngressPathConfig {
  id: string;
  path: string;
  pathType: IngressPathType;
  servicePort: number;
}

export interface IngressRuleConfig {
  id: string;
  host: string;
  paths: IngressPathConfig[];
}

export interface IngressTlsConfig {
  enabled: boolean;
  secretName: string;
  hosts: string[];
}

export interface IngressConfig {
  enabled: boolean;
  name: string;
  ingressClassName: string;
  annotations: KeyValueEntry[];
  tls: IngressTlsConfig;
  rules: IngressRuleConfig[];
}

export interface KubeForgeConfig {
  deployment: DeploymentConfig;
  service: ServiceConfig;
  configMap: ConfigMapConfig;
  secret: SecretConfig;
  ingress: IngressConfig;
}

export interface GeneratedManifest {
  filename: ManifestFilename;
  kind: ManifestKind;
  name: string;
  namespace: string;
  yaml: string;
}

export interface ManifestWarning {
  id: string;
  severity: "warning" | "info";
  section: "deployment" | "service" | "configMap" | "secret" | "ingress";
  message: string;
}

export interface GenerateManifestsResult {
  manifests: GeneratedManifest[];
  combinedYaml: string;
  warnings: ManifestWarning[];
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatarUrl: string;
}

export interface GitHubStatusResponse {
  configured: boolean;
  connected: boolean;
  user: GitHubUser | null;
}

export interface GitHubPushRequest {
  repositoryName: string;
  description: string;
  isPrivate: boolean;
  commitMessage: string;
  secretMode: SecretMode;
  githubToken?: string;
  config: KubeForgeConfig;
}

export interface DynamicGitHubOAuthRequest {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface GitHubPushResponse {
  repoFullName: string;
  htmlUrl: string;
  branch: string;
  commitSha: string;
  commitUrl: string;
  files: ManifestFilename[];
}
