"use client";

import { useCallback, useMemo, useState } from "react";
import type {
  ConfigMapConfig,
  DeploymentConfig,
  GenerateManifestsResult,
  IngressConfig,
  KubeForgeConfig,
  SecretConfig,
  ServiceConfig,
} from "@/types/k8s";
import { createDefaultConfig } from "@/lib/k8s/defaults";
import { generateManifests } from "@/lib/k8s/generator";
import {
  formatZodIssues,
  kubeForgeConfigSchema,
} from "@/lib/k8s/validators";

export type ConfigSection =
  | "deployment"
  | "envResources"
  | "probesSecurity"
  | "service"
  | "configMap"
  | "secret"
  | "ingress";

export function useKubeForge() {
  // Intentionally kept strictly in React memory — never persisted to localStorage.
  const [config, setConfig] = useState<KubeForgeConfig>(() => createDefaultConfig());
  const [activeTab, setActiveTab] = useState<ConfigSection>("deployment");

  const validation = useMemo(() => {
    const parsed = kubeForgeConfigSchema.safeParse(config);
    if (parsed.success) {
      return {
        isValid: true,
        errors: {} as Record<string, string>,
        errorCount: 0,
      };
    }
    const errors = formatZodIssues(parsed.error);
    return {
      isValid: false,
      errors,
      errorCount: Object.keys(errors).length,
    };
  }, [config]);

  const generated: GenerateManifestsResult = useMemo(() => {
    return generateManifests(config);
  }, [config]);

  const sectionErrors = useMemo<Record<ConfigSection, number>>(() => {
    const counts: Record<ConfigSection, number> = {
      deployment: 0,
      envResources: 0,
      probesSecurity: 0,
      service: 0,
      configMap: 0,
      secret: 0,
      ingress: 0,
    };

    for (const path of Object.keys(validation.errors)) {
      if (path.startsWith("deployment.envVars") || path.startsWith("deployment.resources")) {
        counts.envResources += 1;
      } else if (
        path.startsWith("deployment.livenessProbe") ||
        path.startsWith("deployment.readinessProbe") ||
        path.startsWith("deployment.securityContext")
      ) {
        counts.probesSecurity += 1;
      } else if (path.startsWith("deployment")) {
        counts.deployment += 1;
      } else if (path.startsWith("service")) {
        counts.service += 1;
      } else if (path.startsWith("configMap")) {
        counts.configMap += 1;
      } else if (path.startsWith("secret")) {
        counts.secret += 1;
      } else if (path.startsWith("ingress")) {
        counts.ingress += 1;
      }
    }

    return counts;
  }, [validation.errors]);

  const updateDeployment = useCallback(
    (patch: Partial<DeploymentConfig>) => {
      setConfig((prev) => ({
        ...prev,
        deployment: { ...prev.deployment, ...patch },
      }));
    },
    [],
  );

  const updateService = useCallback((patch: Partial<ServiceConfig>) => {
    setConfig((prev) => ({
      ...prev,
      service: { ...prev.service, ...patch },
    }));
  }, []);

  const updateConfigMap = useCallback((patch: Partial<ConfigMapConfig>) => {
    setConfig((prev) => ({
      ...prev,
      configMap: { ...prev.configMap, ...patch },
    }));
  }, []);

  const updateSecret = useCallback((patch: Partial<SecretConfig>) => {
    setConfig((prev) => ({
      ...prev,
      secret: { ...prev.secret, ...patch },
    }));
  }, []);

  const updateIngress = useCallback((patch: Partial<IngressConfig>) => {
    setConfig((prev) => ({
      ...prev,
      ingress: { ...prev.ingress, ...patch },
    }));
  }, []);

  const resetConfig = useCallback(() => {
    setConfig(createDefaultConfig());
  }, []);

  return {
    config,
    activeTab,
    setActiveTab,
    validation,
    sectionErrors,
    generated,
    updateDeployment,
    updateService,
    updateConfigMap,
    updateSecret,
    updateIngress,
    resetConfig,
  };
}
