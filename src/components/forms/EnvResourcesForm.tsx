"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  ConfigMapConfig,
  DeploymentConfig,
  EnvVarConfig,
  EnvVarSourceType,
  SecretConfig,
} from "@/types/k8s";
import {
  Field,
  inputClass,
  inputErrorClass,
  SectionCard,
  selectClass,
} from "@/components/ui/Field";

interface EnvResourcesFormProps {
  deployment: DeploymentConfig;
  configMap: ConfigMapConfig;
  secret: SecretConfig;
  errors: Record<string, string>;
  onChange: (patch: Partial<DeploymentConfig>) => void;
}

function makeEnvId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? `env-${crypto.randomUUID()}`
    : `env-${Date.now()}`;
}

export function EnvResourcesForm({
  deployment,
  configMap,
  secret,
  errors,
  onChange,
}: EnvResourcesFormProps) {
  const cmKeys = configMap.data.map((d) => d.key).filter(Boolean);
  const secretKeys = secret.data.map((d) => d.key).filter(Boolean);

  const handleAddEnv = () => {
    onChange({
      envVars: [
        ...deployment.envVars,
        {
          id: makeEnvId(),
          name: "",
          source: "value",
          value: "",
          refKey: "",
        },
      ],
    });
  };

  const handleUpdateEnv = (id: string, patch: Partial<EnvVarConfig>) => {
    onChange({
      envVars: deployment.envVars.map((env) =>
        env.id === id ? { ...env, ...patch } : env,
      ),
    });
  };

  const handleRemoveEnv = (id: string) => {
    onChange({ envVars: deployment.envVars.filter((env) => env.id !== id) });
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Resource Requests & Limits"
        description="Guaranteed scheduling capacity (requests) and hard caps (limits)."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="CPU Request"
            htmlFor="res-cpu-req"
            error={errors["deployment.resources.cpuRequest"]}
            hint="e.g. 100m, 0.5, 1"
          >
            <input
              id="res-cpu-req"
              type="text"
              value={deployment.resources.cpuRequest}
              onChange={(e) =>
                onChange({
                  resources: {
                    ...deployment.resources,
                    cpuRequest: e.target.value,
                  },
                })
              }
              placeholder="100m"
              className={`${inputClass} font-mono ${
                errors["deployment.resources.cpuRequest"] ? inputErrorClass : ""
              }`}
            />
          </Field>

          <Field
            label="CPU Limit"
            htmlFor="res-cpu-lim"
            error={errors["deployment.resources.cpuLimit"]}
            hint="e.g. 500m, 2"
          >
            <input
              id="res-cpu-lim"
              type="text"
              value={deployment.resources.cpuLimit}
              onChange={(e) =>
                onChange({
                  resources: {
                    ...deployment.resources,
                    cpuLimit: e.target.value,
                  },
                })
              }
              placeholder="500m"
              className={`${inputClass} font-mono ${
                errors["deployment.resources.cpuLimit"] ? inputErrorClass : ""
              }`}
            />
          </Field>

          <Field
            label="Memory Request"
            htmlFor="res-mem-req"
            error={errors["deployment.resources.memoryRequest"]}
            hint="e.g. 128Mi, 512Mi, 1Gi"
          >
            <input
              id="res-mem-req"
              type="text"
              value={deployment.resources.memoryRequest}
              onChange={(e) =>
                onChange({
                  resources: {
                    ...deployment.resources,
                    memoryRequest: e.target.value,
                  },
                })
              }
              placeholder="128Mi"
              className={`${inputClass} font-mono ${
                errors["deployment.resources.memoryRequest"] ? inputErrorClass : ""
              }`}
            />
          </Field>

          <Field
            label="Memory Limit"
            htmlFor="res-mem-lim"
            error={errors["deployment.resources.memoryLimit"]}
            hint="e.g. 512Mi, 2Gi"
          >
            <input
              id="res-mem-lim"
              type="text"
              value={deployment.resources.memoryLimit}
              onChange={(e) =>
                onChange({
                  resources: {
                    ...deployment.resources,
                    memoryLimit: e.target.value,
                  },
                })
              }
              placeholder="512Mi"
              className={`${inputClass} font-mono ${
                errors["deployment.resources.memoryLimit"] ? inputErrorClass : ""
              }`}
            />
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        title="Environment Variables"
        description="Define literal values or reference individual keys from ConfigMap / Secret."
        action={
          <button
            type="button"
            onClick={handleAddEnv}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2c3c5a] bg-[#141d31] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50 hover:text-sky-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Add variable
          </button>
        }
      >
        {deployment.envVars.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#24324c] bg-[#0b1220]/50 px-3 py-4 text-center text-xs text-slate-500">
            No explicit environment variables configured. Enabled ConfigMap/Secret envFrom mounts still apply.
          </p>
        ) : (
          <div className="space-y-3">
            {deployment.envVars.map((env, idx) => {
              const nameErr = errors[`deployment.envVars.${idx}.name`];
              const sourceErr = errors[`deployment.envVars.${idx}.source`];
              const refErr = errors[`deployment.envVars.${idx}.refKey`];
              const sourceKeys = env.source === "configMapKeyRef" ? cmKeys : secretKeys;

              return (
                <div
                  key={env.id}
                  className="space-y-2 rounded-lg border border-[#1f2b42] bg-[#0b1220]/60 p-3"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_160px_36px]">
                    <input
                      type="text"
                      value={env.name}
                      onChange={(e) =>
                        handleUpdateEnv(env.id, { name: e.target.value })
                      }
                      placeholder="ENV_VAR_NAME"
                      aria-label={`Environment variable name ${idx + 1}`}
                      className={`${inputClass} font-mono text-xs ${nameErr ? inputErrorClass : ""}`}
                    />
                    <select
                      value={env.source}
                      onChange={(e) => {
                        const nextSource = e.target.value as EnvVarSourceType;
                        const nextKeys =
                          nextSource === "configMapKeyRef" ? cmKeys : secretKeys;
                        handleUpdateEnv(env.id, {
                          source: nextSource,
                          refKey: nextKeys[0] ?? "",
                        });
                      }}
                      aria-label={`Environment variable source ${idx + 1}`}
                      className={`${selectClass} text-xs ${sourceErr ? inputErrorClass : ""}`}
                    >
                      <option value="value">Direct value</option>
                      <option value="configMapKeyRef">ConfigMap key</option>
                      <option value="secretKeyRef">Secret key</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemoveEnv(env.id)}
                      aria-label="Remove environment variable"
                      className="rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {env.source === "value" ? (
                    <input
                      type="text"
                      value={env.value}
                      onChange={(e) =>
                        handleUpdateEnv(env.id, { value: e.target.value })
                      }
                      placeholder="Value"
                      aria-label={`Environment variable value ${idx + 1}`}
                      className={`${inputClass} font-mono text-xs`}
                    />
                  ) : (
                    <select
                      value={env.refKey}
                      onChange={(e) =>
                        handleUpdateEnv(env.id, { refKey: e.target.value })
                      }
                      aria-label={`Referenced key ${idx + 1}`}
                      className={`${selectClass} font-mono text-xs ${refErr ? inputErrorClass : ""}`}
                    >
                      <option value="">
                        {sourceKeys.length === 0
                          ? `No ${env.source === "configMapKeyRef" ? "ConfigMap" : "Secret"} keys defined`
                          : "Select key..."}
                      </option>
                      {sourceKeys.map((key) => (
                        <option key={key} value={key}>
                          {key}
                        </option>
                      ))}
                    </select>
                  )}

                  {nameErr || sourceErr || refErr ? (
                    <p className="text-xs text-rose-400">
                      {nameErr ?? sourceErr ?? refErr}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
